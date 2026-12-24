import json
import os
import streamlit as st
from agent import client, MODEL_NAME, TOOLS, TOOL_MAP

st.set_page_config(page_title="Local Coding Agent IDE", page_icon="🤖", layout="wide")
st.title("🤖 Local Coding Agent (No-Code IDE)")

# Default workspace
if "workspace" not in st.session_state:
    st.session_state.workspace = os.path.abspath(os.path.join(os.getcwd(), ".."))

# Initialize chat history
if "messages" not in st.session_state:
    st.session_state.messages = [
        {
            "role": "system",
            "content": (
                "You are a helpful local coding agent. You can inspect files, "
                "write code, and run terminal commands using your tools. "
                "Always work inside the current working directory and explain clearly."
            ),
        }
    ]

# Sidebar: Project Workspace & File Explorer
with st.sidebar:
    st.header("📁 Project Workspace")
    new_workspace = st.text_input("Project Folder Path:", value=st.session_state.workspace)
    if new_workspace != st.session_state.workspace:
        if os.path.isdir(new_workspace):
            st.session_state.workspace = os.path.abspath(new_workspace)
            st.success("Workspace updated!")
        else:
            st.error("Folder not found!")

    # Ensure agent runs inside the selected workspace
    if os.path.isdir(st.session_state.workspace):
        os.chdir(st.session_state.workspace)

    st.caption(f"**Model:** `{MODEL_NAME}`")
    col1, col2 = st.columns(2)
    with col1:
        if st.button("🔄 Refresh"):
            st.rerun()
    with col2:
        if st.button("🗑️ Clear Chat"):
            st.session_state.messages = st.session_state.messages[:1]
            st.rerun()

    st.divider()
    st.subheader("📂 File Explorer")
    ignore_dirs = {"node_modules", ".git", "__pycache__", ".venv", "venv"}
    try:
        items = sorted(os.listdir(st.session_state.workspace))
        for item in items:
            if item in ignore_dirs:
                continue
            full_path = os.path.join(st.session_state.workspace, item)
            icon = "📁" if os.path.isdir(full_path) else "📄"
            st.text(f"{icon} {item}")
    except Exception as e:
        st.error(f"Cannot list files: {e}")

# Display chat messages
for msg in st.session_state.messages:
    if isinstance(msg, dict):
        role = msg.get("role")
        content = msg.get("content", "")
    else:
        role = msg.role
        content = msg.content or ""

    if role in ("user", "assistant") and content:
        with st.chat_message(role):
            st.markdown(content)

# User input
if prompt := st.chat_input("Tell the agent what to build or edit in this project..."):
    st.session_state.messages.append({"role": "user", "content": prompt})
    with st.chat_message("user"):
        st.markdown(prompt)

    with st.chat_message("assistant"):
        response_placeholder = st.empty()

        while True:
            with st.spinner("Thinking..."):
                response = client.chat.completions.create(
                    model=MODEL_NAME,
                    messages=st.session_state.messages,
                    tools=TOOLS,
                )
            msg = response.choices[0].message
            st.session_state.messages.append(msg)

            if msg.tool_calls:
                for tool_call in msg.tool_calls:
                    name = tool_call.function.name
                    args = json.loads(tool_call.function.arguments or "{}")
                    with st.expander(f"🛠️ Tool: `{name}`", expanded=False):
                        st.json(args)
                        func = TOOL_MAP.get(name)
                        result = func(**args) if func else f"Unknown tool: {name}"
                        st.text(str(result))

                    st.session_state.messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": tool_call.id,
                            "content": str(result),
                        }
                    )
            else:
                response_placeholder.markdown(msg.content or "")
                break
