# LMS chatbot

1. Open the [LMS home page](http://127.0.0.1:5173/).
2. Select the robot icon in the bottom-right corner.
3. Type a question or select a suggested question. Answers include the PDF page that supports them.

The Home page chatbot reads `LMSPRD.PDF` from the project root. Express loads the file through the PDF MCP service and refreshes its cached text when the file changes. Visitors can use the chatbot without signing in.

Try **What is this PDF for?** for a short overview citing page 1, or **Which courses are free?** for **Web Development Foundations**, citing page 2. Ask **What is the cafeteria Wi-Fi password?** to see the response when an answer is missing.

See [MCP and model setup](mcp.md#document-chat-with-pdf-mcp).
