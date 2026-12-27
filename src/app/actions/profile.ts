"use server";

import { collection, deleteDoc, doc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { revalidatePath } from "next/cache";
import fs from "fs/promises";
import path from "path";
import { requireSession } from "../../lib/session";
import { hashPassword, verifyPassword } from "../../lib/password";

export interface UserProfileData {
  id: string;
  email: string;
  name: string;
  role: string;
  department?: string;
  phone?: string;
  designation?: string;
  cabin?: string;
  bio?: string;
}

export interface CustomFacultySection {
  id: string;
  title: string;
  type: "text" | "table";
  content?: string;
  columns?: string[];
  rows?: string[][];
}

export interface AdminFacultyItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  departmentId?: string;
  qualification: string;
  almaMater?: string;
  cabin: string;
  experience: string;
  specialization: string;
  bio: string;
  publicationsCount?: number;
  patentsCount?: number;
  researchAreas?: string[];
  coursesTaught?: string[];
  officeHours?: string;
  gender?: "m" | "f";
  isHod?: boolean;
  image?: string;
  educationDetails?: string;
  teachingExperience?: string;
  researchExperience?: string;
  booksPublished?: string;
  journalPapers?: string;
  conferencePapers?: string;
  workshopsAttended?: string;
  refresherCourses?: string;
  scholarshipsAwards?: string;
  administrativePositions?: string;
  committeeMemberships?: string;
  originalId?: string;
  customSections?: CustomFacultySection[];
}

const DEPT_ID_MAP: Record<string, string> = {
  "Artificial Intelligence and Machine Learning": "aiml",
  "AI & ML": "aiml",
  "Chemical Engineering": "che",
  "Civil Engineering": "ce",
  "Computer Science and Engineering": "cse",
  "Computer Science & Engineering": "cse",
  "Electrical and Electronics Engineering": "eee",
  "Electrical & Electronics Engineering": "eee",
  "Electronics and Communications Engineering": "ece",
  "Electronics & Communication Engineering": "ece",
  "Mechanical Engineering": "me",
  "Metallurgical & Materials Engineering": "mme",
  "Metallurgical and Materials Engineering": "mme",
  "Mathematics": "maths",
  "Mathematics & Sciences": "maths",
  "Physics": "physics",
  "Chemistry": "chem",
  "Bio-Sciences": "bio",
  "Biological Sciences": "bio",
  "Humanities & Social Sciences": "humanities",
  "Humanities and Social Sciences": "humanities"
};

function getTargetFilePaths(): string[] {
  const cwd = process.cwd();
  const root = cwd.includes("admin-panel") ? path.resolve(cwd, "..") : cwd;
  return [
    path.resolve(root, "src/data/faculty_records.json"),
    path.resolve(root, "admin-panel/src/data/faculty_records.json")
  ];
}

async function ensureFacultyFile(): Promise<AdminFacultyItem[]> {
  const targets = getTargetFilePaths();
  for (const p of targets) {
    try {
      const data = await fs.readFile(p, "utf-8");
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {}
  }

  // If no file yet, return empty list
  return [];
}

export async function getUserProfile(email: string): Promise<UserProfileData | null> {
  try {
    const session = await requireSession();
    const targetEmail = email.trim().toLowerCase();
    if (session.role !== "admin" && session.email !== targetEmail) {
      return null;
    }

    const snap = await getDocs(query(collection(db, "users"), where("email", "==", targetEmail)));
    const userDoc = snap.docs[0];
    const user: Record<string, any> | null = userDoc ? { id: userDoc.id, ...(userDoc.data() as Record<string, any>) } : null;
    if (!user) return null;
    return {
      id: String(user.id),
      email: String(user.email),
      name: String(user.name || "Administrator"),
      role: String(user.role || "ADMIN")
    };
  } catch (err) {
    console.error("Failed to get user profile:", err);
    return null;
  }
}

export async function updateUserProfile(data: {
  email: string;
  name: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const session = await requireSession();
    const targetEmail = data.email.trim().toLowerCase();
    if (session.role !== "admin" && session.email !== targetEmail) {
      return { success: false, message: "Forbidden: You can only update your own profile." };
    }

    const snap = await getDocs(query(collection(db, "users"), where("email", "==", targetEmail)));
    const userDoc = snap.docs[0];
    const user: Record<string, any> | null = userDoc ? { id: userDoc.id, ...(userDoc.data() as Record<string, any>) } : null;
    if (!user) {
      return { success: false, message: "User not found in system." };
    }

    if (data.newPassword) {
      if (!data.currentPassword) {
        return { success: false, message: "Please enter your current password to set a new one." };
      }
      const { valid } = verifyPassword(data.currentPassword, String(user.password || ""));
      if (!valid) {
        console.warn(`[SECURITY] Failed password change attempt for ${targetEmail}`);
        return { success: false, message: "Current password does not match." };
      }
      if (data.newPassword.length < 6) {
        return { success: false, message: "New password must be at least 6 characters long." };
      }
    }

    const updatePayload: Record<string, any> = {
      name: data.name
    };

    if (data.newPassword) {
      updatePayload.password = hashPassword(data.newPassword);
      console.info(`[SECURITY] Password updated for ${targetEmail}`);
    }

    await updateDoc(doc(db, "users", user.id), updatePayload);
    return { success: true, message: "Profile updated successfully!" };
  } catch (err: any) {
    console.error("Error updating user profile:", err);
    return { success: false, message: err?.message || "Failed to update profile." };
  }
}

export async function getFacultyRecords(): Promise<AdminFacultyItem[]> {
  const session = await requireSession();
  const snap = await getDocs(collection(db, "faculty"));
  const records = (JSON.parse(
    JSON.stringify(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }))
    )
  ) as AdminFacultyItem[]).sort((a: any, b: any) => {
    const aNum = parseInt(String(a.employeeId || ""), 10);
    const bNum = parseInt(String(b.employeeId || ""), 10);
    if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
    if (!isNaN(aNum)) return -1;
    if (!isNaN(bNum)) return 1;
    return (a.name || "").localeCompare(b.name || "");
  });
  if (session.role === "faculty") {
    return records.filter(
      (r) => r.email?.trim().toLowerCase() === session.email
    );
  }
  return records;
}

export async function saveFacultyRecord(record: Omit<AdminFacultyItem, "id"> & { id?: string }): Promise<{ success: boolean; item: AdminFacultyItem }> {
  const session = await requireSession();
  const snap = await getDocs(collection(db, "faculty"));
  const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) } as AdminFacultyItem));
  let savedItem: AdminFacultyItem;

  if (session.role === "faculty") {
    record = { ...record, email: session.email };
  }

  const deptId = record.departmentId || DEPT_ID_MAP[record.department] || "cse";

  if (session.role === "faculty") {
    const existing = list.find(
      (f) => f.email?.trim().toLowerCase() === session.email
    );
    const id = existing ? existing.id : `${deptId}-fac-${Date.now()}`;
    savedItem = {
      ...(existing || {}),
      ...record,
      id,
      email: session.email,
      departmentId: deptId,
    } as AdminFacultyItem;
  } else if (record.id) {
    const existing = list.find(f => f.id === record.id || f.originalId === record.id);
    const id = existing ? existing.id : (record.id || `${deptId}-fac-${Date.now()}`);
    savedItem = {
      ...(existing || {}),
      ...record,
      id,
      departmentId: deptId,
    } as AdminFacultyItem;
  } else {
    savedItem = {
      ...record,
      id: `${deptId}-fac-${Date.now()}`,
      departmentId: deptId,
    } as AdminFacultyItem;
  }

  await setDoc(doc(db, "faculty", savedItem.id), savedItem);

  try {
    revalidatePath("/faculty-profile");
  } catch {}

  return { success: true, item: savedItem };
}

export async function deleteFacultyRecord(id: string): Promise<{ success: boolean }> {
  await requireSession(["admin"]);
  await deleteDoc(doc(db, "faculty", id));

  try {
    revalidatePath("/faculty-profile");
  } catch {}

  return { success: true };
}
