# Local Coding Agent (Phase 1)

## Setup
1. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Make sure **Ollama** is running and you have a model pulled (e.g., `qwen2.5-coder:7b` or your current local model):
   ```bash
   ollama pull qwen2.5-coder:7b
   ```
3. Update `MODEL_NAME` in `agent.py` to match the exact model name you have in Ollama.

## Run
```bash
python agent.py
```
