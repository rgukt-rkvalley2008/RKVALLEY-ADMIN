"use server";

import { cookies } from "next/headers";
import { collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import {
  createSessionToken,
  getSession,
  SESSION_COOKIE_NAME,
} from "../../lib/session";
import { hashPassword, verifyPassword } from "../../lib/password";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLogin,
} from "../../lib/rateLimit";

export async function verifyUserLogin(email: string, password?: string) {
  const emailId = email.trim().toLowerCase();

  if (!emailId || !password) {
    return { success: false, error: "Email and password are required." };
  }

  const rate = checkLoginRateLimit(emailId);
  if (!rate.allowed) {
    console.warn(`[SECURITY] Rate limit exceeded for login attempt: ${emailId}`);
    return {
      success: false,
      error: `Too many failed login attempts. Try again in ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s).`,
    };
  }

  const snap = await getDocs(query(collection(db, "users"), where("email", "==", emailId)));
  const userDoc = snap.docs[0];
  const user: Record<string, any> | null = userDoc ? { id: userDoc.id, ...(userDoc.data() as Record<string, any>) } : null;

  let normalizedRole: "admin" | "faculty" = "faculty";
  let displayName = "Administrator";

  if (user && typeof user.password === "string") {
    const { valid, needsRehash } = verifyPassword(password, user.password);
    if (!valid) {
      recordFailedLogin(emailId);
      console.warn(`[SECURITY] Failed login (invalid password): ${emailId}`);
      return { success: false, error: "Invalid email or password." };
    }

    if (needsRehash) {
      try {
        await updateDoc(doc(db, "users", user.id), {
          password: hashPassword(password),
        });
      } catch (err) {
        console.error("[SECURITY] Failed to upgrade legacy password hash:", err);
      }
    }

    normalizedRole = String(user.role || "").toLowerCase() === "admin" ? "admin" : "faculty";
    displayName = String(user.name || "Administrator");
  } else {
    const facSnap = await getDocs(query(collection(db, "faculty"), where("email", "==", emailId)));
    const facDoc = facSnap.docs[0];
    const fac = facDoc ? (facDoc.data() as Record<string, any>) : null;
    if (!fac || !fac.employeeId || String(fac.employeeId).trim() !== password.trim()) {
      recordFailedLogin(emailId);
      console.warn(`[SECURITY] Failed faculty login: ${emailId}`);
      return { success: false, error: "Invalid email or password." };
    }
    normalizedRole = "faculty";
    displayName = String(fac.name || "Faculty Member");
  }

  clearLoginRateLimit(emailId);

  const token = createSessionToken(emailId, normalizedRole);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });

  console.info(`[SECURITY] Successful login (${normalizedRole}): ${emailId}`);
  return { success: true, role: normalizedRole };
}

export async function getCurrentSession() {
  const session = await getSession();
  if (!session) return null;
  return { email: session.email, role: session.role };
}

export async function logoutSession() {
  const session = await getSession();
  if (session) {
    console.info(`[SECURITY] Logout: ${session.email}`);
  }
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
