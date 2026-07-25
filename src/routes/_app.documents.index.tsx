import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { FileText, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { extractText } from "@/lib/extract-text";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_app/documents/")({
  head: () => ({ meta: [{ title: "Documents — DocTutor" }] }),
  component: DocumentsPage,
});

const MAX_SIZE = 25 * 1024 * 1024;

function DocumentsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [uploading, setUploading] = useState<string | null>(null);

  const docs = useQuery({
    queryKey: ["documents", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const onDrop = useCallback(
    async (files: File[]) => {
      if (!user) return;
      for (const file of files) {
        if (file.size > MAX_SIZE) {
          toast.error(`${file.name} is too large (max 25MB)`);
          continue;
        }
        try {
          setUploading(file.name);
          const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
          if (!["pdf", "docx", "txt"].includes(ext)) {
            throw new Error("Only PDF, DOCX, or TXT are supported.");
          }
          // --- TEMP DIAGNOSTICS ---
          const { data: sess } = await supabase.auth.getSession();
          console.log("[upload] session user id:", sess.session?.user?.id);
          console.log("[upload] context user id:", user.id);
          console.log("[upload] has access token:", !!sess.session?.access_token);
          // --- END DIAGNOSTICS ---
          // 1. extract text in the browser
          const { text, charCount } = await extractText(file);
          // 2. upload original to storage
          const path = `${user.id}/${crypto.randomUUID()}-${file.name}`;
          const { error: upErr } = await supabase.storage
            .from("documents")
            .upload(path, file, { contentType: file.type || undefined });
          if (upErr) {
            console.error("[upload] storage error:", upErr);
            throw upErr;
          }
          // 3. insert metadata
          const { error: insErr } = await supabase.from("documents").insert({
            user_id: user.id,
            title: file.name.replace(/\.[^.]+$/, ""),
            file_name: file.name,
            file_path: path,
            file_type: ext,
            file_size: file.size,
            extracted_text: text,
            char_count: charCount,
          });
          if (insErr) {
            console.error("[upload] documents insert error:", insErr);
            throw insErr;
          }
          toast.success(`Uploaded ${file.name}`);
        } catch (e) {
          console.error(e);
          toast.error(e instanceof Error ? e.message : "Upload failed");
        } finally {
          setUploading(null);
          qc.invalidateQueries({ queryKey: ["documents"] });
        }
      }
    },
    [user, qc],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "text/plain": [".txt"],
    },
    multiple: true,
  });

  async function deleteDoc(id: string, path: string) {
    if (!confirm("Delete this document?")) return;
    await supabase.storage.from("documents").remove([path]);
    await supabase.from("documents").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["documents"] });
    toast.success("Deleted");
  }

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title font-display">Documents</h1>
        <p className="page-copy mt-2 max-w-3xl text-muted-foreground">
          Upload your study materials. We'll extract the text so you can chat, summarize, and quiz.
        </p>
      </div>

      <div
        {...getRootProps()}
        className={
          "rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors sm:p-12 " +
          (isDragActive
            ? "border-accent bg-accent/10"
            : "border-border bg-card hover:border-accent/60")
        }
      >
        <input {...getInputProps()} />
        {uploading ? (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-sm text-muted-foreground">Processing {uploading}…</p>
          </div>
        ) : (
          <>
            <Upload className="mx-auto h-10 w-10 text-muted-foreground" />
            <h3 className="mt-4 font-display text-2xl">Drop files here</h3>
            <p className="mt-1 text-sm text-muted-foreground">PDF, DOCX, or TXT · up to 25MB</p>
            <Button className="mt-6">Choose files</Button>
          </>
        )}
      </div>

      <section>
        <h2 className="mb-4 font-display text-2xl">Your library</h2>
        {docs.isLoading ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">Loading…</Card>
        ) : !docs.data?.length ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">Nothing here yet.</Card>
        ) : (
          <div className="grid gap-2 xl:grid-cols-2 2xl:grid-cols-3">
            {docs.data.map((d) => (
              <Card key={d.id} className="flex min-w-0 items-center gap-3 p-3 sm:gap-4 sm:p-4">
                <FileText className="h-5 w-5 shrink-0 text-accent" />
                <Link
                  to="/documents/$docId"
                  params={{ docId: d.id }}
                  className="min-w-0 flex-1 hover:text-accent"
                >
                  <div className="truncate font-medium">{d.title}</div>
                  <div className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {d.file_type.toUpperCase()} · {((d.file_size ?? 0) / 1024).toFixed(0)} KB ·{" "}
                    {(d.char_count ?? 0).toLocaleString()} chars · uploaded{" "}
                    {formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}
                  </div>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  onClick={() => deleteDoc(d.id, d.file_path)}
                  aria-label={`Delete ${d.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
