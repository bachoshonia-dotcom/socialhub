"use client";
import useSWR from "swr";
import type { Me } from "@/types";

export function useMe() {
  const { data, mutate, isLoading } = useSWR<Me>("/api/me");
  return { me: data, mutate, isLoading };
}
