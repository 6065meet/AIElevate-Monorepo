FROM vllm/vllm-openai:gemma4

WORKDIR /app
COPY entrypoint.sh .

EXPOSE 8000

ENTRYPOINT ["/app/entrypoint.sh"]
