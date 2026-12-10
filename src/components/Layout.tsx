import type { Session } from "@supabase/supabase-js";
import { Box, Button, Typography } from "@mui/material";
import { LogOut, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BrandLogo } from "./BrandLogo";
import { SuanRotFaiPm25Widget } from "./SuanRotFaiPm25Widget";
import type { NavItem, PrimaryRoute } from "../types";

export function Layout({
  session,
  route,
  navItems,
  onLogout,
  demoMode = false,
  children,
}: {
  session: Session | null;
  route: PrimaryRoute;
  navItems: NavItem[];
  onLogout: () => void;
  demoMode?: boolean;
  children: ReactNode;
}) {
  const title = navItems.find((item) => item.key === route)?.label ?? "Today";
  const [profileOpen, setProfileOpen] = useState(false);
  const email = demoMode ? "โหมดตัวอย่าง (Demo)" : session?.user.email ?? "ผู้ใช้ Supabase";
  const profileInitial = demoMode ? "D" : email.trim().slice(0, 1).toUpperCase();
  const closeProfile = () => setProfileOpen(false);

  return (
    <Box className="app-shell">
      <Box component="aside">
        <Box className="app-title">
          <BrandLogo wide />
        </Box>
        <Box className="desktop-nav" component="nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <a className={route === item.key ? "active" : ""} href={`#/${item.key}`} key={item.key}>
                <Icon size={18} />
                {item.label}
              </a>
            );
          })}
        </Box>
        <Button className="logout" onClick={onLogout} startIcon={<LogOut size={18} />}>
          ออกจากระบบ
        </Button>
      </Box>

      <Box component="main">
        <Box component="header">
          <Box>
            <Typography component="p" variant="body2">
              แดชบอร์ดซ้อมวิ่งส่วนตัว
            </Typography>
            <Typography component="h1" variant="h4">
              {title}
            </Typography>
          </Box>
          <div className="header-actions">
            <SuanRotFaiPm25Widget />
            <button
              className="profile-trigger"
              onClick={() => setProfileOpen((open) => !open)}
              type="button"
              aria-label="เปิดโปรไฟล์"
              aria-expanded={profileOpen}
            >
              <span className="profile-avatar" aria-hidden="true">{profileInitial}</span>
              <span className="profile-label">{email}</span>
            </button>
          </div>
        </Box>
        {demoMode && (
          <div className="demo-banner" role="status" aria-label="โหมดตัวอย่าง">
            <span className="demo-banner-pill">
              <span className="demo-banner-dot" aria-hidden="true" />
              โหมดตัวอย่าง (Demo Data)
            </span>
            <button className="demo-exit-btn" onClick={onLogout} type="button">
              ออก
            </button>
          </div>
        )}
        {children}
      </Box>

      <Box className="mobile-tabbar" component="nav" aria-label="เมนูหลักมือถือ">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <a className={route === item.key ? "active" : ""} href={`#/${item.key}`} key={item.key} onClick={closeProfile}>
              <Icon size={20} />
              <span>{item.label}</span>
            </a>
          );
        })}
      </Box>

      {profileOpen && <button className="mobile-sheet-backdrop" aria-label="ปิดเมนู" onClick={closeProfile} type="button" />}

      {profileOpen && (
        <Box className="mobile-sheet profile-sheet" role="dialog" aria-label="โปรไฟล์">
          <div className="sheet-head">
            <div>
              <span>โปรไฟล์</span>
              <strong>ข้อมูลผู้ใช้</strong>
            </div>
            <button className="sheet-icon-button" onClick={closeProfile} type="button" aria-label="ปิดโปรไฟล์">
              <X size={18} />
            </button>
          </div>
          <div className="profile-card">
            <span className="profile-avatar large" aria-hidden="true">{profileInitial}</span>
            <div>
              <span>เข้าสู่ระบบด้วย</span>
              <strong>{email}</strong>
            </div>
          </div>
          <button className="sheet-logout" onClick={onLogout} type="button">
            <LogOut size={18} />
            ออกจากระบบ
          </button>
        </Box>
      )}
    </Box>
  );
}
