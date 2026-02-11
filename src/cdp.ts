export const CDP_PORT = 9222;

export async function injectCdpCss(css: string): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json`);
    const targets = (await res.json()) as { webSocketDebuggerUrl?: string }[];
    const pageTarget = targets.find((t) => t.webSocketDebuggerUrl);

    if (!pageTarget?.webSocketDebuggerUrl) return false;

    return new Promise((resolve) => {
      const ws = new WebSocket(pageTarget.webSocketDebuggerUrl!);
      const timeout = setTimeout(() => {
        ws.close();
        resolve(false);
      }, 5000);

      ws.onopen = () => {
        const script = `
          (function() {
            const style = document.createElement('style');
            style.textContent = ${JSON.stringify(css)};
            (document.head || document.documentElement).appendChild(style);
          })();
        `;
        ws.send(
          JSON.stringify({
            id: 1,
            method: "Page.addScriptToEvaluateOnNewDocument",
            params: { source: script },
          }),
        );
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string);
        if (msg.id === 1) {
          clearTimeout(timeout);
          ws.send(
            JSON.stringify({
              id: 2,
              method: "Runtime.evaluate",
              params: {
                expression: `
              (function() {
                const style = document.createElement('style');
                style.textContent = ${JSON.stringify(css)};
                (document.head || document.documentElement).appendChild(style);
              })();
            `,
              },
            }),
          );
        }
        if (msg.id === 2) {
          ws.close();
          resolve(true);
        }
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        resolve(false);
      };
    });
  } catch {
    return false;
  }
}

export async function takeCdpScreenshot(): Promise<Buffer | null> {
  try {
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json`);
    const targets = (await res.json()) as { webSocketDebuggerUrl?: string }[];
    const pageTarget = targets.find((t) => t.webSocketDebuggerUrl);

    if (!pageTarget?.webSocketDebuggerUrl) {
      return null;
    }

    return new Promise((resolve) => {
      const ws = new WebSocket(pageTarget.webSocketDebuggerUrl!);
      const timeout = setTimeout(() => {
        ws.close();
        resolve(null);
      }, 5000);

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            id: 1,
            method: "Page.captureScreenshot",
            params: { format: "png" },
          }),
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string);
          if (msg.id === 1 && msg.result?.data) {
            clearTimeout(timeout);
            ws.close();
            resolve(Buffer.from(msg.result.data, "base64"));
          }
        } catch {
          clearTimeout(timeout);
          ws.close();
          resolve(null);
        }
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}
