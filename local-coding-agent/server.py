import json
import os
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse, StreamingResponse
from pydantic import BaseModel
from agent import client, MODEL_NAME, TOOLS, TOOL_MAP

app = FastAPI(title="Local AI Code Studio")

# Global state
WORKSPACE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CHAT_HISTORY = [
    {
        "role": "system",
        "content": (
            "You are an expert AI coding agent inside a VS Code-like IDE. "
            "You can inspect files, write code, and run terminal commands using your tools. "
            "Always work inside the current working directory and explain clearly."
        ),
    }
]


class WorkspaceReq(BaseModel):
    path: str


class FileSaveReq(BaseModel):
    path: str
    content: str


class ModelReq(BaseModel):
    model: str


class ChatReq(BaseModel):
    message: str


@app.get("/", response_class=HTMLResponse)
def get_index():
    html_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
    with open(html_path, "r", encoding="utf-8") as f:
        return f.read()


@app.get("/api/info")
def get_info():
    available = ["qwen2.5-coder:14b", "qwen3:14b", "qwen3.5:9b", "qwen2.5-coder:7b", "qwen3.5:4b", "qwen2.5-coder:3b"]
    if MODEL_NAME not in available:
        available.insert(0, MODEL_NAME)
    return {"workspace": WORKSPACE, "model": MODEL_NAME, "models": available}


@app.post("/api/model")
def set_model(req: ModelReq):
    global MODEL_NAME
    MODEL_NAME = req.model
    return {"model": MODEL_NAME}


@app.post("/api/workspace/browse")
def browse_workspace():
    global WORKSPACE
    import tkinter as tk
    from tkinter import filedialog

    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    selected = filedialog.askdirectory(initialdir=WORKSPACE, title="Select Project Folder")
    root.destroy()

    if selected:
        WORKSPACE = os.path.abspath(selected)
        os.chdir(WORKSPACE)
    return {"workspace": WORKSPACE, "selected": bool(selected)}


@app.post("/api/workspace")
def set_workspace(req: WorkspaceReq):
    global WORKSPACE
    if not os.path.isdir(req.path):
        raise HTTPException(status_code=400, detail="Directory not found")
    WORKSPACE = os.path.abspath(req.path)
    os.chdir(WORKSPACE)
    return {"workspace": WORKSPACE}


@app.get("/api/files")
def list_workspace_files(dir_path: str = None):
    target = os.path.abspath(dir_path) if dir_path else WORKSPACE
    ignore = {"node_modules", ".git", "__pycache__", ".venv", "venv"}
    folders, files = [], []
    try:
        for name in sorted(os.listdir(target), key=str.lower):
            if name in ignore:
                continue
            full = os.path.join(target, name)
            entry = {"name": name, "is_dir": os.path.isdir(full), "path": full}
            if entry["is_dir"]:
                folders.append(entry)
            else:
                files.append(entry)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    return {"workspace": target, "items": folders + files}


@app.get("/api/file")
def read_workspace_file(path: str):
    if not os.path.isfile(path):
        raise HTTPException(status_code=404, detail="File not found")
    try:
        with open(path, "r", encoding="utf-8") as f:
            return {"path": path, "content": f.read()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/file")
def save_workspace_file(req: FileSaveReq):
    try:
        with open(req.path, "w", encoding="utf-8") as f:
            f.write(req.content)
        return {"status": "saved", "path": req.path}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/chat/clear")
def clear_chat():
    global CHAT_HISTORY
    CHAT_HISTORY = CHAT_HISTORY[:1]
    return {"status": "cleared"}


@app.post("/api/chat")
def chat_with_agent(req: ChatReq):
    os.chdir(WORKSPACE)
    CHAT_HISTORY.append({"role": "user", "content": req.message})

    def event_stream():
        while True:
            response = client.chat.completions.create(
                model=MODEL_NAME,
                messages=CHAT_HISTORY,
                tools=TOOLS,
            )
            msg = response.choices[0].message
            CHAT_HISTORY.append(msg)

            if msg.tool_calls:
                for tool_call in msg.tool_calls:
                    name = tool_call.function.name
                    args = json.loads(tool_call.function.arguments or "{}")
                    yield json.dumps({"type": "tool", "tool": name, "args": args}) + "\n"

                    func = TOOL_MAP.get(name)
                    result = func(**args) if func else f"Unknown tool: {name}"
                    CHAT_HISTORY.append(
                        {
                            "role": "tool",
                            "tool_call_id": tool_call.id,
                            "content": str(result),
                        }
                    )
            else:
                yield json.dumps({"type": "reply", "reply": msg.content or ""}) + "\n"
                break

    return StreamingResponse(event_stream(), media_type="application/x-ndjson")
