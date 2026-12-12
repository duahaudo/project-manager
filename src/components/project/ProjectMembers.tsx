"use client";
import { createContext, useContext } from "react";

const MembersContext = createContext<string[]>([]);

export const useMembers = () => useContext(MembersContext);

export function MembersProvider({ members, children }: { members: string[]; children: React.ReactNode }) {
  return <MembersContext.Provider value={members}>{children}</MembersContext.Provider>;
}
