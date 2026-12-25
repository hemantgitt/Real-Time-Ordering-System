"use client";

// Last safety net: used only if the root layout itself fails, so it brings its own <html> and plain styles.
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F5EFE2", color: "#1B2F2A", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, margin: 0 }}>Something went wrong</h1>
          <p style={{ opacity: 0.7, fontSize: 14 }}>Please try again.</p>
          <button onClick={() => retry()} style={{ marginTop: 16, height: 48, padding: "0 28px", border: 0, borderRadius: 999, background: "#B5502A", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
