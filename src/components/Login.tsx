import type { FormEvent } from "react";
import { useState } from "react";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { BrandLogo } from "./BrandLogo";
import { supabase, supabaseConfigured } from "../supabase";

export function Login({ onDemoLogin }: { onDemoLogin?: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loginWithPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(false);
      setMessage("เข้าสู่ระบบไม่สำเร็จ ตรวจอีเมล/รหัสผ่าน หรือเพิ่มผู้ใช้ใน Supabase ก่อน");
      return;
    }
    // เข้าได้หลายเครื่องพร้อมกัน — ไม่ revoke session ของเครื่องอื่น
    setBusy(false);
  }

  return (
    <main className="login-shell">
      <Stack component="section" className="login-panel">
        <div className="login-brand">
          <BrandLogo compact />
          <div className="login-brand-copy">
            <span className="login-eyebrow">10K Training Dashboard</span>
            <Typography component="h1" variant="h4">
              แดชบอร์ดวิ่ง
            </Typography>
          </div>
        </div>
        <Typography variant="body2" color="text.secondary">
          เข้าสู่ระบบด้วยอีเมล/รหัสผ่านของผู้ใช้ Supabase ที่ถูกเพิ่มไว้แล้วเท่านั้น
        </Typography>
        {!supabaseConfigured ? (
          <Alert severity="warning">ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY</Alert>
        ) : (
          <Stack component="form" onSubmit={loginWithPassword} spacing={1.75}>
            <TextField
              type="email"
              id="login-email"
              name="username"
              label="อีเมล Supabase"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
              fullWidth
            />
            <TextField
              type="password"
              id="login-password"
              name="current-password"
              label="รหัสผ่าน"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              fullWidth
            />
            <Button
              disabled={busy}
              type="submit"
              variant="contained"
              color="secondary"
              size="large"
              fullWidth
              sx={{ minHeight: 46, mt: 0.5 }}
            >
              {busy ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
            </Button>
          </Stack>
        )}
        {message && <Alert severity="error">{message}</Alert>}
        {onDemoLogin && (
          <Button
            type="button"
            variant="outlined"
            color="primary"
            size="large"
            fullWidth
            onClick={onDemoLogin}
            sx={{ minHeight: 44 }}
          >
            เข้าดูโหมดตัวอย่าง (Demo Mode)
          </Button>
        )}
      </Stack>
    </main>
  );
}
