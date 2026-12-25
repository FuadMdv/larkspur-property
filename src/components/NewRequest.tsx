"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ComponentProps } from "react";
import { Drawer } from "./Drawer";
import { RequestForm } from "./RequestForm";

/** For requests that did not come through the tenant page. */
export function NewRequest(props: Pick<ComponentProps<typeof RequestForm>, "tenants" | "sampleMessage" | "acceptsPhotos">) {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button className="button" onClick={() => setIsOpen(true)}><Plus />New request</button>
      {isOpen && <Drawer title="New request" onClose={() => setIsOpen(false)}><RequestForm {...props} onDone={(id) => router.push(`/orders/${id}`)} /></Drawer>}
    </>
  );
}
