import os
from dotenv import load_dotenv
import json
from openai import AsyncOpenAI
from fastmcp import Client
import time
load_dotenv(override=True)


def _wrap_single_think(text: str) -> str:
    # ensure exactly one <think>...</think> pair
    inner = text.replace("<think>", "").replace("</think>", "").strip()
    return f"<think>{inner}</think>" if inner else "<think></think>"

from typing import Any, Dict, Tuple, Optional

def _extract_usage(resp: Any) -> Dict[str, int]:
    """
    Tries to extract token usage from common OpenAI-compatible response shapes.
    Returns zeros if not available.
    """
    usage = getattr(resp, "usage", None) or (resp.get("usage") if isinstance(resp, dict) else None)
    if not usage:
        return {"input_tokens": 0, "output_tokens": 0, "total_tokens": 0}

    # object-style
    prompt = getattr(usage, "prompt_tokens", None)
    completion = getattr(usage, "completion_tokens", None)
    total = getattr(usage, "total_tokens", None)

    # dict-style fallback
    if isinstance(usage, dict):
        prompt = usage.get("prompt_tokens", prompt)
        completion = usage.get("completion_tokens", completion)
        total = usage.get("total_tokens", total)

    prompt = int(prompt or 0)
    completion = int(completion or 0)
    total = int(total or (prompt + completion))

    return {"input_tokens": prompt, "output_tokens": completion, "total_tokens": total}


class LLMClient:
    """
    Unified LLM client for Qwen with MCP tool integration.
    """

    def __init__(self, 
                 mcp_server_path="http://localhost:5002/sse", 
                 model="Qwen/Qwen3-32B",
                 base_url: str | None = None):
        
        effective_base_url = base_url or os.getenv("TT_API_BASE_URL")

        if effective_base_url is None:
            raise ValueError("TT_API_BASE_URL is not set and no base_url was provided")
        
        self.llm_client = AsyncOpenAI(
            api_key=os.getenv("TT_API_KEY"),
            base_url=effective_base_url
        )
        self.model = model
        self.mcp_server_path = mcp_server_path

    async def list_mcp_tools(self):
        async with Client(self.mcp_server_path) as mcp_client:
            return await mcp_client.list_tools()

    async def chat_with_thinking_budget_struct(
        self,
        messages,
        schema: dict,
        think_budget: int = 128,
        temperature: float = 0.0,
    ):
        """
        Two-call flow with NO streaming and structured JSON output:

          1) Phase-1: request a short <think>…</think> (capped via think_budget; stop at </think>)
          2) Phase-2: request the final answer as a single function call (tool) that
             returns JSON matching `schema`. No <think> in this phase.

        Args:
            messages: OpenAI-style chat messages.
            schema: JSON Schema dict used as the `parameters` for the function tool.
            think_budget: Max tokens allocated to the thinking pass (approx).
            temperature: Sampling temperature.

        Returns:
            (parsed_result, think_text, work_messages)

            parsed_result: `dict` (if JSON parsed OK) or `str` (fallback).
            think_text: the <think>...</think> block used in phase 2.
            work_messages: full message history used in phase 2 (for debugging/logging).
        """
        # -------- Phase 1: thinking only (no tools, no streaming) --------
        try:
            print(f"\nLLM thinking input size: {len(str(messages))}, words: {len(str(messages).split(" "))}\n")
            think_resp = await self.llm_client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=temperature,
                max_tokens=think_budget + 8,  # small cushion for closing tag, etc.
                stop=["</think>"],
                extra_body={"chat_template_kwargs": {"enable_thinking": True}},
            )
        except Exception:
            # Degrade gracefully: no thinking, no answer
            empty_think = "<think></think>"
            return None, empty_think, list(messages)
        
        choice = think_resp.choices[0].message if think_resp.choices else None
        ct = getattr(choice, "content", None) if choice else None
        raw_think = f"{ct or ''}".strip()
        think_text = _wrap_single_think(raw_think)

        # -------- Phase 2: structured answer via function tool (no thinking) --------
        tools = [
            {
                "type": "function",
                "function": {
                    "name": "structured_answer",
                    "description": "Return the final structured answer as JSON.",
                    "parameters": schema,
                },
            }
        ]

        work_messages = list(messages) + [
            {
                "role": "assistant",
                "content": think_text,
            },
            {
                "role": "user",
                "content": (
                    "Provide the final answer based on the thinking above. "
                    "Return the result ONLY via the `structured_answer` function, "
                    "matching the given JSON schema."
                ),
            },
        ]

        try:
            print(f"\n{len(str(schema).split(' '))} words in schema\n")
            print(f"\nLLM final input size: {len(str(work_messages))}, words: {len(str(work_messages).split(" "))}\n")
            final_resp = await self.llm_client.chat.completions.create(
                model=self.model,
                messages=work_messages,
                temperature=temperature,
                tools=tools,
                # Force the model to actually call our function
                #tool_choice={
                #    "type": "function",
                #    "function": {"name": "structured_answer"},
                #},
                extra_body={"chat_template_kwargs": {"enable_thinking": False}},
            )
        except Exception:
            # If phase 2 fails, at least return the thinking
            return None, think_text, work_messages

        parsed_result = None

        usage = {}
        try:
            th_usage = _extract_usage(think_resp)
            input_tokens = th_usage.get("input_tokens", 0)
            f_usage = _extract_usage(final_resp)
            output_tokens = f_usage.get("output_tokens", 0)
            usage = {"input_tokens": input_tokens, "output_tokens": output_tokens, "total_tokens": input_tokens + output_tokens}
        except Exception:
            pass
        print(usage)
        if final_resp.choices:
            msg = final_resp.choices[0].message

            # Preferred path: we get a tool call with JSON arguments
            tool_calls = getattr(msg, "tool_calls", None)
            if tool_calls:
                tc = tool_calls[0]
                args_str = getattr(tc.function, "arguments", "") or ""
                try:
                    parsed_result = json.loads(args_str)
                except Exception:
                    # Fallback: return raw arguments string
                    parsed_result = args_str
            else:
                # Fallback path: try to parse content as JSON, or just return as text
                content = msg.content or ""
                try:
                    parsed_result = json.loads(content)
                except Exception:
                    parsed_result = content

        return parsed_result, think_text, usage #work_messages


    async def chat_completion(self, messages, thinking=False, temperature=0.0, max_tokens=None):
        response = await self.llm_client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=temperature,
            stream=False,
            max_tokens=max_tokens,
            extra_body={"chat_template_kwargs": {"enable_thinking": thinking}}
        )
        return response.choices[0].message.content



    async def chat_completion_struct(self, messages, thinking=False, temperature=0.0, schema=None, max_tokens=None):
        
        if schema is None:
            return await self.chat_completion(messages, thinking=thinking, temperature=temperature)

        tools=[{
            "type": "function",
            "function": {
                "name": "function_name",
                "description": "a description",
                "parameters": schema
            }
        }]

        response = await self.llm_client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=temperature,
            stream=False,
            tools=tools,
            max_tokens=max_tokens,
            extra_body={"chat_template_kwargs": {"enable_thinking": thinking}}
        )
        return response.choices[0]#.message.tool_calls[0].function.arguments


    async def chat_with_thinking_budget(
        self,
        messages,
        think_budget: int = 128,
        temperature: float = 0.0,
        show_think: bool = True,
    ):
        """
        Two-call flow with NO streaming and NO tool usage:
          1) Phase-1: request a short <think>…</think> (capped via think_budget; stop at </think>)
          2) Phase-2: request the final answer (no <think> in output)

        Returns:
            (final_answer_text, think_text)
        """
        # -------- Phase 1: budgeted thinking (no tools, no streaming) --------
        try:
            think_resp = await self.llm_client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=temperature,
                max_tokens=think_budget + 8,  # small cushion for tags
                stop=["</think>"],
                extra_body={"chat_template_kwargs": {"enable_thinking": True}},
            )
        except Exception as e:
            # If the think pass fails, degrade gracefully by returning empty think and no answer.
            return "", "<think></think>"

        choice = think_resp.choices[0].message if think_resp.choices else None
        ct = getattr(choice, "content", None) if choice else None
        print(ct)
        raw_think = f"{ct or ''}".strip()
        raw_think+="</think>"

        # -------- Phase 2: final answer (no <think>, no tools, no streaming) --------
        work_messages = list(messages) + [
            {"role": "assistant", "content": raw_think},
            {"role": "user", "content": "Provide the final answer based on the thinking above."},
        ]

        try:
            final_resp = await self.llm_client.chat.completions.create(
                model=self.model,
                messages=work_messages,
                temperature=temperature,
                # stop=["<think>"],
                # Disable externalized thinking to reduce chance of <think> leakage in final
                extra_body={"chat_template_kwargs": {"enable_thinking": False}},
            )
        except Exception:
            return "", raw_think

        final_text = ""
        if final_resp.choices:
            final_text = final_resp.choices[0].message.content or ""

        return final_text, raw_think, work_messages


    async def chat_completion_with_tools(self, messages, max_iterations=5, temperature=0.0, logging=False, response_model=None):
        async with Client(self.mcp_server_path) as mcp_client:
            tools_list = await mcp_client.list_tools()
            tools = [
                {
                    "type": "function",
                    "function": {
                        "name": tool.name,
                        "description": tool.description or "",
                        "parameters": tool.inputSchema
                    }
                }
                for tool in tools_list
            ]
            for _ in range(max_iterations):
                stream = await self.llm_client.chat.completions.create(
                    model=self.model,
                    messages=messages,
                    tools=tools,
                    stream=True,
                    temperature=temperature,
                    timeout=300,
                    extra_body={"chat_template_kwargs": {"enable_thinking": False}},
                )
                full_content, tool_calls = "", []
                current_tool_call = None

                async for chunk in stream:
                    if not getattr(chunk, "choices", None):
                        continue
                    delta = chunk.choices[0].delta

                    if delta.content:
                        full_content += delta.content

                    if delta.tool_calls:
                        for tc in delta.tool_calls:
                            if tc.index is not None:
                                while len(tool_calls) <= tc.index:
                                    tool_calls.append({
                                        "id": "",
                                        "type": "function",
                                        "function": {"name": "", "arguments": ""}
                                    })
                                current_tool_call = tool_calls[tc.index]
                            if tc.id:
                                current_tool_call["id"] = tc.id
                            if tc.function:
                                if tc.function.name:
                                    current_tool_call["function"]["name"] = tc.function.name
                                if tc.function.arguments:
                                    current_tool_call["function"]["arguments"] += tc.function.arguments

                if not tool_calls or not tool_calls[0].get("id"):
                    if response_model is not None:
                        repair_prompt = (
                            f"Convert the following output to valid JSON matching this schema:\n"
                            f"{response_model.schema_json()}\n\n"
                            f"Output:\n{full_content}"
                        )
                        repair_response = await self.llm_client.chat.completions.create(
                            model=self.model,
                            messages=[
                                {"role": "system", "content": "You are a JSON formatter and validator."},
                                {"role": "user", "content": repair_prompt}
                            ],
                            temperature=0.0,
                            extra_body={"chat_template_kwargs": {"enable_thinking": False}},
                        )
                        json_str = repair_response.choices[0].message.content
                        return response_model.model_validate_json(json_str)
                    return full_content

                messages.append({
                    "role": "assistant",
                    "content": full_content if full_content else None,
                    "tool_calls": tool_calls
                })

                for tc in tool_calls:
                    tool_name = tc["function"]["name"]
                    args_json = tc["function"]["arguments"] or "{}"
                    try:
                        tool_args = json.loads(args_json)
                    except Exception:
                        tool_args = {}
                    if logging:
                        print(f"🔧 Calling tool: {tool_name}\n   Arguments: {tool_args}\n")
                    try:
                        result = await mcp_client.call_tool(tool_name, tool_args)
                        tool_result = result.content[0].text if getattr(result, "content", None) else str(result)
                        if logging:
                            print(f"📊 Tool result preview: {tool_result[:200]}...\n")
                    except Exception as e:
                        tool_result = f"Error executing tool: {e}"
                        if logging:
                            print(f"❌ {tool_result}\n")

                    messages.append({
                        "role": "tool",
                        "tool_call_id": tc["id"],
                        "content": tool_result
                    })

        return full_content

    async def chat_with_thinking_budget_and_tools(
        self,
        messages,
        think_budget=128,
        temperature=0.0,
        max_iterations=5,
        logging=False,
        show_think=True,
    ):
        """
        Two-call flow:
          1) Phase-1: stream <think>…</think> only (capped; stop at </think>)
          2) Phase-2: stream final answer with MCP tool calls (iterates on tools)
        Returns: (final_answer_text, think_text)
        """
        # -------- Phase 1: budgeted thinking (no tools) --------
        think_buf = []
        stream1 = await self.llm_client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=temperature,
            stream=True,
            extra_body={"chat_template_kwargs": {"enable_thinking": True}},
            max_tokens=think_budget + 8,
            stop=["</think>"],
        )

        async for chunk in stream1:
            if not getattr(chunk, "choices", None):
                continue
            delta = chunk.choices[0].delta

            rc = getattr(delta, "reasoning_content", None)
            if rc:
                think_buf.append(rc)
                if show_think:
                    print(rc, end="", flush=True)

            tok = getattr(delta, "content", None)
            if tok:
                think_buf.append(tok)
                if show_think:
                    print(tok, end="", flush=True)

        think_str = _wrap_single_think("".join(think_buf))
        if show_think:
            print()

        # -------- Phase 2: final answer with tools (streaming) --------
        async with Client(self.mcp_server_path) as mcp_client:
            tools_list = await mcp_client.list_tools()
            tools = [
                {
                    "type": "function",
                    "function": {
                        "name": tool.name,
                        "description": tool.description or "",
                        "parameters": tool.inputSchema,
                    },
                }
                for tool in tools_list
            ]

            work_messages = list(messages) + [
                {"role": "assistant", "content": think_str},
                {"role": "user", "content": "Provide the final answer based on the thinking above. Do NOT include <think>."},
            ]
            #print(work_messages)
            final_text = ""

            for _ in range(max_iterations):
                stream2 = await self.llm_client.chat.completions.create(
                    model=self.model,
                    messages=work_messages,
                    tools=tools,
                    stream=True,
                    temperature=temperature,
                    timeout=300,
                    extra_body={"chat_template_kwargs": {"enable_thinking": True}},
                )

                full_content, tool_calls = "", []
                current_tool_call = None

                async for chunk in stream2:
                    if not getattr(chunk, "choices", None):
                        continue
                    delta = chunk.choices[0].delta

                    # ignore reasoning_content in phase-2
                    _ = getattr(delta, "reasoning_content", None)

                    tok = getattr(delta, "content", None)
                    if tok:
                        tok = tok.replace("<think>", "").replace("</think>", "")
                        if tok:
                            full_content += tok
                            print(tok, end="", flush=True)

                    if delta.tool_calls:
                        for tc in delta.tool_calls:
                            if tc.index is not None:
                                while len(tool_calls) <= tc.index:
                                    tool_calls.append({
                                        "id": "",
                                        "type": "function",
                                        "function": {"name": "", "arguments": ""},
                                    })
                                current_tool_call = tool_calls[tc.index]
                            if tc.id:
                                current_tool_call["id"] = tc.id
                            if tc.function:
                                if tc.function.name:
                                    current_tool_call["function"]["name"] = tc.function.name
                                if tc.function.arguments:
                                    current_tool_call["function"]["arguments"] += tc.function.arguments

                print()  # newline after this streaming burst

                if not tool_calls or not tool_calls[0].get("id"):
                    final_text = full_content
                    break

                work_messages.append({
                    "role": "assistant",
                    "content": full_content if full_content else None,
                    "tool_calls": tool_calls,
                })

                for tc in tool_calls:
                    name = tc["function"]["name"]
                    args_json = tc["function"]["arguments"] or "{}"
                    try:
                        args = json.loads(args_json)
                    except Exception:
                        args = {}
                    if logging:
                        print(f"🔧 Calling tool: {name}\n   Args: {args}")

                    try:
                        result = await mcp_client.call_tool(name, args)
                        tool_result = result.content[0].text if getattr(result, "content", None) else str(result)
                        if logging:
                            preview = tool_result[:200].replace("\n", " ")
                            print(f"📊 Tool result: {preview}...\n")
                    except Exception as e:
                        tool_result = f"Error executing tool: {e}"
                        if logging:
                            print(f"❌ {tool_result}\n")

                    work_messages.append({
                        "role": "tool",
                        "tool_call_id": tc["id"],
                        "content": tool_result,
                    })

            return final_text, think_str




    async def ping(self, timeout: float = 5.0):
        """
        Quick health check for the underlying model endpoint.

        Returns:
            (ok, latency_ms, resp)

            ok         - True if the model responded successfully, False otherwise.
            latency_ms - Round-trip latency in milliseconds (or None on failure).
            resp       - Raw response object (or None on failure).
        """
        start = time.perf_counter()
        try:
            resp = await self.llm_client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": "ping"}],
                temperature=0.0,
                max_tokens=1,
                stream=False,
                timeout=timeout,
                extra_body={"chat_template_kwargs": {"enable_thinking": False}},
            )
            end = time.perf_counter()
        except Exception as e:
            print(f"Ping failed: {e}")
            return False, None, None

        ok = bool(getattr(resp, "choices", None))
        latency_ms = (end - start) * 1000.0
        return ok, latency_ms, resp


if __name__ == "__main__":
    import asyncio

    base_urls = [
        "http://172.176.161.195:9211/v1",
        "http://172.176.161.195:9212/v1",
        "http://172.176.161.195:9213/v1",
        "http://172.176.161.195:9214/v1",
        "http://172.176.161.195:9215/v1",
        "http://172.176.161.195:9216/v1",
        "http://172.176.161.195:9218/v1",
    ]

    async def check_one(base_url: str, timeout: float = 10.0):
        client = LLMClient(base_url=base_url)
        ok, latency_ms, _ = await client.ping(timeout=timeout)

        if ok:
            print(f"[{base_url}] ✅ Model is responding "
                  f"(⏱ {latency_ms:.2f} ms)" if latency_ms is not None else
                  f"[{base_url}] ✅ Model is responding (latency unknown)")
        else:
            print(f"[{base_url}] ❌ Model did NOT respond OK")

    async def main():
        # run all pings in parallel
        tasks = [check_one(url) for url in base_urls]
        await asyncio.gather(*tasks)

    asyncio.run(main())