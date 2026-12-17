
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    };

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { ...cors, "Content-Type": "application/json" }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    try {
      if (url.pathname === "/") {
        return json({
          app: "ALL IN ONE",
          status: "online",
          features: [
            "News", "RSS", "Sports", "Education",
            "Technology", "Videos", "Reels", "Users"
          ]
        });
      }

      if (url.pathname === "/api/health") {
        return json({ status: "ok", database: !!env.DB });
      }

      if (!env.DB) {
        return json({ error: "D1 database not connected. Bind DB first." }, 500);
      }

      if (url.pathname === "/api/setup" && request.method === "POST") {
        await env.DB.batch([
          env.DB.prepare(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )`),
          env.DB.prepare(`CREATE TABLE IF NOT EXISTS posts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            title TEXT,
            content TEXT,
            media_url TEXT,
            category TEXT DEFAULT 'general',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )`),
          env.DB.prepare(`CREATE TABLE IF NOT EXISTS feeds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            url TEXT UNIQUE,
            category TEXT
          )`)
        ]);
        return json({ success: true, message: "Database tables created" });
      }

      if (url.pathname === "/api/posts" && request.method === "GET") {
        const posts = await env.DB.prepare(
          "SELECT * FROM posts ORDER BY id DESC LIMIT 100"
        ).all();
        return json(posts.results);
      }

      if (url.pathname === "/api/posts" && request.method === "POST") {
        const body = await request.json();
        if (!body.title && !body.content) {
          return json({ error: "Title or content required" }, 400);
        }

        const result = await env.DB.prepare(
          "INSERT INTO posts (user_id,title,content,media_url,category) VALUES (?,?,?,?,?)"
        ).bind(
          body.user_id || null,
          body.title || "",
          body.content || "",
          body.media_url || "",
          body.category || "general"
        ).run();

        return json({ success: true, id: result.meta.last_row_id });
      }

      if (url.pathname === "/api/feeds" && request.method === "GET") {
        const feeds = await env.DB.prepare(
          "SELECT * FROM feeds ORDER BY id DESC"
        ).all();
        return json(feeds.results);
      }

      if (url.pathname === "/api/feeds" && request.method === "POST") {
        const body = await request.json();
        if (!body.url || !body.title) {
          return json({ error: "Feed title and URL required" }, 400);
        }

        await env.DB.prepare(
          "INSERT OR IGNORE INTO feeds (title,url,category) VALUES (?,?,?)"
        ).bind(body.title, body.url, body.category || "news").run();

        return json({ success: true });
      }

      return json({ error: "Endpoint not found" }, 404);

    } catch (error) {
      return json({ error: error.message }, 500);
    }
  }
};
