
export async function POST(request: Request) {
  try {
    const { message } = await request.json();

    if (typeof message !== "string" || !message.trim()) {
      return Response.json(
        { reply: "Please enter a message." },
        { status: 400 }
      );
    }

    const response = await fetch(
      "http://localhost:11434/api/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemma3:1b",
          messages: [
            { role: "user", content: message }
          ],
          stream: false
        })
      }
    );

    if (!response.ok) {
      throw new Error("Model request failed");
    }

    const data = await response.json();

    return Response.json({
      reply: data.message.content
    });

  } catch {
    return Response.json(
      { reply: "AI connection failed. Check Ollama." },
      { status: 500 }
    );
  }
}
