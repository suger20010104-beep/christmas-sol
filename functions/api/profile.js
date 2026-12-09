
import { json, clean, keyOf, hashPw, same, newSession, authed, sanitize } from "../_lib/auth.js";

export async function onRequest({ request, env }) {
  let stage = "초기화";

  try {
    const db = env.DB;

    if (!db) {
      return json({ error: "데이터베이스 연결이 설정되지 않았어요." }, 500);
    }

    if (request.method === "POST") {
      stage = "요청 본문 읽기";

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: "잘못된 요청이에요." }, 400);
      }

      if (!body || typeof body !== "object") {
        return json({ error: "잘못된 요청이에요." }, 400);
      }

      const nick = clean(body.nick);
      const pw = typeof body.pw === "string" ? body.pw : "";

      if (!nick) return json({ error: "아이디를 입력해 주세요." }, 400);
      if (pw.length < 4 || pw.length > 64) {
        return json({ error: "비밀번호는 4~64자로 입력해 주세요." }, 400);
      }

      const key = keyOf(nick);

      stage = "계정 조회";
      const rec = await db.prepare(
        "SELECT nick,salt,hash,profile,fails,lock_until FROM accounts WHERE nick_key=?"
      ).bind(key).first();

      if (body.action === "register") {
        if (rec) return json({ error: "이미 사용 중인 아이디예요." }, 409);

        stage = "비밀번호 암호화";
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const saltHex = [...salt].map(x => x.toString(16).padStart(2, "0")).join("");
        const hash = await hashPw(pw, saltHex);

        stage = "계정 저장";
        await db.prepare(
          "INSERT INTO accounts (nick_key,nick,salt,hash,profile,fails,lock_until,created_at) VALUES (?,?,?,?,NULL,0,0,?)"
        ).bind(key, nick, saltHex, hash, Date.now()).run();

        stage = "회원가입 세션 생성";
        const token = await newSession(db, nick);

        return json({ token, nick, profile: null });
      }

      if (body.action === "login") {
        if (rec && rec.lock_until > Date.now()) {
          return json({ error: "시도가 너무 많아요. 5분 뒤에 다시 해주세요." }, 429);
        }

        stage = "로그인 비밀번호 확인";
        if (!rec || !same(rec.hash, await hashPw(pw, rec.salt))) {
          if (rec) {
            let fails = (rec.fails || 0) + 1;
            let lock = 0;

            if (fails >= 5) {
              lock = Date.now() + 5 * 60 * 1000;
              fails = 0;
            }

            await db.prepare(
              "UPDATE accounts SET fails=?,lock_until=? WHERE nick_key=?"
            ).bind(fails, lock, key).run();
          }

          return json({ error: "아이디 또는 비밀번호가 틀렸어요." }, 401);
        }

        await db.prepare(
          "UPDATE accounts SET fails=0,lock_until=0 WHERE nick_key=?"
        ).bind(key).run();

        let profile = null;
        try {
          profile = rec.profile ? JSON.parse(rec.profile) : null;
        } catch {}

        stage = "로그인 세션 생성";
        const token = await newSession(db, rec.nick);

        return json({ token, nick: rec.nick, profile });
      }

      return json({ error: "잘못된 요청이에요." }, 400);
    }

    stage = "로그인 인증";
    const a = await authed(request, db);
    if (!a) return json({ error: "로그인이 필요해요." }, 401);

    if (request.method === "GET") {
      stage = "프로필 조회";
      const rec = await db.prepare(
        "SELECT nick,profile FROM accounts WHERE nick_key=?"
      ).bind(keyOf(a.nick)).first();

      if (!rec) return json({ error: "로그인이 필요해요." }, 401);

      let profile = null;
      try {
        profile = rec.profile ? JSON.parse(rec.profile) : null;
      } catch {}

      return json({ nick: rec.nick, profile });
    }

    if (request.method === "PUT") {
      stage = "프로필 저장";
      let body;

      try {
        body = await request.json();
      } catch {
        return json({ error: "잘못된 요청이에요." }, 400);
      }

      if (!body?.profile || typeof body.profile !== "object") {
        return json({ error: "잘못된 요청이에요." }, 400);
      }

      const profile = JSON.stringify(sanitize(body.profile));

      await db.prepare(
        "UPDATE accounts SET profile=? WHERE nick_key=?"
      ).bind(profile, keyOf(a.nick)).run();

      return json({ ok: true });
    }

    if (request.method === "DELETE") {
      stage = "로그아웃";
      await db.prepare(
        "DELETE FROM sessions WHERE token=?"
      ).bind(a.token).run();

      return json({ ok: true });
    }

    return json({ error: "지원하지 않는 요청이에요." }, 405);

  } catch (err) {
    console.error("PROFILE API ERROR:", stage, err);

    return json({
      error: "서버 내부 오류가 발생했어요.",
      stage,
      detail: String(err?.message || err)
    }, 500);
  }
}
