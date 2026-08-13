"""Quick test of refactored LLM client."""

import os
import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent))

from dotenv import load_dotenv
from pydantic import BaseModel, Field

load_dotenv(override=True)

from utils.llm_client import LLMClientQwen3Azure


class SimpleTest(BaseModel):
    """Simple test model."""
    answer: str = Field(description="The answer")
    confidence: float = Field(description="Confidence 0-1")


def test_chat_completion():
    """Test basic chat_completion with schema."""
    print("\n=== Testing chat_completion ===")
    
    client = LLMClientQwen3Azure()
    schema = SimpleTest.model_json_schema()
    
    messages = [
        {"role": "system", "content": "You are a helpful assistant. Answer concisely."},
        {"role": "user", "content": "What is 2 + 2? Provide your answer and confidence."}
    ]
    
    try:
        result = client.chat_completion(
            messages=messages,
            temperature=0.0,
            response_schema=schema,
        )
        
        print(f"✅ Got response: {result[:100]}...")
        print(f"✅ Response type: {type(result)}")
        
        # Should be a JSON string
        import json
        parsed = json.loads(result)
        validated = SimpleTest.model_validate(parsed)
        
        print(f"✅ Validated: {validated}")
        print(f"   Answer: {validated.answer}")
        print(f"   Confidence: {validated.confidence}")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()


def test_generate_structured_output():
    """Test generate_structured_output helper."""
    print("\n=== Testing generate_structured_output ===")
    
    client = LLMClientQwen3Azure()
    
    try:
        result = client.generate_structured_output(
            system_message="You are a helpful assistant.",
            user_message="What is the capital of France? Provide answer and confidence.",
            response_model=SimpleTest,
            temperature=0.0,
        )
        
        print(f"✅ Got response: {result}")
        print(f"✅ Response type: {type(result)}")
        print(f"   Answer: {result.answer}")
        print(f"   Confidence: {result.confidence}")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    print("Testing refactored LLM client...")
    print(f"Base URL: {os.getenv('QWEN3_BASE_URL')}")
    print(f"API Key: {'set' if os.getenv('QWEN3_API_KEY') else 'NOT SET'}")
    
    test_chat_completion()
    test_generate_structured_output()
    
    print("\n✅ All tests completed!")
