"use client";

import { useEffect, useState } from "react";
import { PageHeader, Select } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface StaffMember {
  id: string;
  name: string;
  email: string;
  roleName: "OWNER" | "MANAGER" | "STAFF";
  isActive: boolean;
  location: { name: string } | null;
}

export default function StaffSettingsPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleName, setRoleName] = useState<"OWNER" | "MANAGER" | "STAFF">("STAFF");

  async function load() {
    const res = await fetch("/api/staff");
    if (res.ok) {
      const data = await res.json();
      setStaff(data.staff ?? []);
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, roleName }),
    });
    if (res.ok) {
      setOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      load();
    }
  }

  async function toggleActive(member: StaffMember) {
    await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: member.id, isActive: !member.isActive }),
    });
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff"
        description="Manage team access across the three application roles: Owner, Manager, and Staff."
        primaryAction={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>Add team member</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add staff account</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <Label htmlFor="st-name">Full name</Label>
                  <Input
                    id="st-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="st-email">Work email</Label>
                  <Input
                    id="st-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="st-pass">Temporary password</Label>
                  <Input
                    id="st-pass"
                    type="password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="st-role">Role</Label>
                  <Select
                    id="st-role"
                    value={roleName}
                    onChange={(e) =>
                      setRoleName(e.target.value as "OWNER" | "MANAGER" | "STAFF")
                    }
                  >
                    <option value="STAFF">STAFF</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="OWNER">OWNER</option>
                  </Select>
                </div>
                <Button type="submit" className="w-full">
                  Create account
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <Surface>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Default Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((m) => (
              <TableRow key={m.id}>
                <TableCell>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">{m.email}</p>
                </TableCell>
                <TableCell>
                  <Badge variant={m.roleName === "OWNER" ? "accent" : "neutral"}>
                    {m.roleName}
                  </Badge>
                </TableCell>
                <TableCell className="text-[var(--text-secondary)]">
                  {m.location?.name ?? "All locations"}
                </TableCell>
                <TableCell>
                  <Badge variant={m.isActive ? "success" : "danger"}>
                    {m.isActive ? "Active" : "Suspended"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => toggleActive(m)}
                  >
                    {m.isActive ? "Suspend" : "Activate"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Surface>
    </div>
  );
}
