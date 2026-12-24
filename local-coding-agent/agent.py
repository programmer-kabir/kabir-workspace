import json
import os
import subprocess
from openai import OpenAI

# ==========================================
# Configuration (Local Ollama / LM Studio)
# ==========================================
LOCAL_BASE_URL = "https://jeremy-surrounding-countries-guns.trycloudflare.com/v1"
API_KEY = "ollama"  # Local server-er jonno dummy key
MODEL_NAME = "qwen2.5-coder:14b"  # Colab T4 GPU 14B model

client = OpenAI(base_url=LOCAL_BASE_URL, api_key=API_KEY)

# ==========================================
# Agent Tools (Funsions)
# ==========================================
def list_files(directory: str = ".") -> str:
    """List files and folders in a directory."""
    try:
        items = os.listdir(directory)
        return "\n".join(items) if items else "(empty directory)"
    except Exception as e:
        return f"Error: {e}"

def read_file(path: str) -> str:
    """Read the contents of a file."""
    try:
        with open(path, "r", encoding="utf-8") as f:
            return f.read()
    except Exception as e:
        return f"Error: {e}"

def write_file(path: str, content: str) -> str:
    """Write or overwrite a file with the given content."""
    try:
        parent = os.path.dirname(path)
        if parent:
            os.makedirs(parent, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
        return f"Successfully wrote to {path}"
    except Exception as e:
        return f"Error: {e}"

def run_command(command: str) -> str:
    """Run a shell command and return its output."""
    try:
        result = subprocess.run(
            command,
            shell=True,
            capture_output=True,
            text=True,
            timeout=60
        )
        output = result.stdout.strip()
        error = result.stderr.strip()
        if result.returncode == 0:
            return output if output else "Command executed successfully (no output)."
        return f"Exit code {result.returncode}\nSTDOUT:\n{output}\nSTDERR:\n{error}"
    except Exception as e:
        return f"Error: {e}"

# Tool definitions for the LLM
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "list_files",
            "description": "List files and directories in a given path.",
            "parameters": {
                "type": "object",
                "properties": {
                    "directory": {"type": "string", "description": "Directory path (default '.')"}
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "Read the full content of a file.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "Path to the file"}
                },
                "required": ["path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "write_file",
            "description": "Create or overwrite a file with new content.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "Path to the file"},
                    "content": {"type": "string", "description": "Full content to write"},
                },
                "required": ["path", "content"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_command",
            "description": "Execute a terminal/shell command.",
            "parameters": {
                "type": "object",
                "properties": {
                    "command": {"type": "string", "description": "The command to run"}
                },
                "required": ["command"],
            },
        },
    },
]

TOOL_MAP = {
    "list_files": list_files,
    "read_file": read_file,
    "write_file": write_file,
    "run_command": run_command,
}

# ==========================================
# Main Agent Loop
# ==========================================
def run_agent():
    messages = [
        {
            "role": "system",
            "content": (
                "You are a helpful local coding agent. You can inspect files, "
                "write code, and run terminal commands using your tools. "
                "Always verify your work when needed and explain clearly."
            ),
        }
    ]

    print(f"Local Coding Agent Ready! (Model: {MODEL_NAME})")
    print("Type 'exit' or 'quit' to stop.\n")

    while True:
        user_input = input("You: ").strip()
        if user_input.lower() in ("exit", "quit"):
            break
        if not user_input:
            continue

        messages.append({"role": "user", "content": user_input})

        while True:
            response = client.chat.completions.create(
                model=MODEL_NAME,
                messages=messages,
                tools=TOOLS,
            )
            msg = response.choices[0].message
            messages.append(msg)

            # If the model wants to call tools
            if msg.tool_calls:
                for tool_call in msg.tool_calls:
                    name = tool_call.function.name
                    args = json.loads(tool_call.function.arguments or "{}")
                    print(f"  [Tool] {name}({args})")

                    func = TOOL_MAP.get(name)
                    result = func(**args) if func else f"Unknown tool: {name}"

                    messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": tool_call.id,
                            "content": str(result),
                        }
                    )
            else:
                # Final answer to the user
                print(f"\nAgent: {msg.content}\n")
                break

if __name__ == "__main__":
    run_agent()
