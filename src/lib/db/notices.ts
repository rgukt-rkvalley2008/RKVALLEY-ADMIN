"use server";

import { addDoc, collection, deleteDoc, doc, getDocs, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { Notice } from "../../types";
import { requireSession } from "../session";

export async function fetchNotices(): Promise<Notice[]> {
  const snap = await getDocs(collection(db, "notices"));
  const notices = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return notices.map((n: any) => ({
    id: String(n.id ?? ""),
    title: String(n.title ?? ""),
    category: String(n.category ?? "Academic"),
    date: n.date ? String(n.date).split("T")[0] : "",
    urgent: Boolean(n.urgent),
    tag: String(n.tag ?? ""),
    summary: String(n.summary ?? ""),
    pdfName: String(n.pdfName ?? ""),
    size: String(n.size ?? "")
  }));
}

function validateNoticeInput(data: Partial<Notice>, requireAll: boolean) {
  if (requireAll && (!data.title?.trim() || !data.category?.trim() || !data.date?.trim())) {
    throw new Error("Title, category, and date are required.");
  }
  if (data.title !== undefined && data.title.trim().length > 500) {
    throw new Error("Notice title is too long.");
  }
  if (data.summary !== undefined && data.summary.length > 20000) {
    throw new Error("Notice summary is too long.");
  }
}

export async function createNotice(notice: Omit<Notice, "id">): Promise<string> {
  await requireSession(["admin"]);
  validateNoticeInput(notice, true);
  const created = await addDoc(collection(db, "notices"), notice);
  return created.id;
}

export async function deleteNotice(id: string): Promise<void> {
  await requireSession(["admin"]);
  if (!id?.trim()) throw new Error("Notice ID is required.");
  await deleteDoc(doc(db, "notices", id));
}

export async function updateNotice(id: string, data: Partial<Notice>): Promise<void> {
  await requireSession(["admin"]);
  if (!id?.trim()) throw new Error("Notice ID is required.");
  validateNoticeInput(data, false);
  await updateDoc(doc(db, "notices", id), data as any);
}
