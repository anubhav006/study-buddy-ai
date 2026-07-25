"use client";

import { useRef, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTodo,
  Loader2,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Sigma,
  SquareCode,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const MAX_IMAGE_MB = 5;

/**
 * Formatting toolbar for the note editor. Active/disabled states come from
 * useEditorState so only this component re-renders on selection changes.
 */
export function EditorToolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      taskList: e.isActive("taskList"),
      blockquote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
      table: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  return (
    <TooltipProvider delayDuration={200}>
      <div className="touch-scroll flex max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-xl border border-border bg-card/90 p-1 shadow-sm backdrop-blur">
        <ToolToggle
          label="Undo"
          icon={Undo2}
          disabled={!state.canUndo}
          onClick={() => chain().undo().run()}
        />
        <ToolToggle
          label="Redo"
          icon={Redo2}
          disabled={!state.canRedo}
          onClick={() => chain().redo().run()}
        />

        <ToolbarDivider />

        <ToolToggle
          label="Heading 1"
          icon={Heading1}
          pressed={state.h1}
          onClick={() => chain().toggleHeading({ level: 1 }).run()}
        />
        <ToolToggle
          label="Heading 2"
          icon={Heading2}
          pressed={state.h2}
          onClick={() => chain().toggleHeading({ level: 2 }).run()}
        />
        <ToolToggle
          label="Heading 3"
          icon={Heading3}
          pressed={state.h3}
          onClick={() => chain().toggleHeading({ level: 3 }).run()}
        />
        <ToolToggle
          label="Paragraph"
          icon={Pilcrow}
          pressed={!state.h1 && !state.h2 && !state.h3 && !state.codeBlock}
          onClick={() => chain().setParagraph().run()}
        />

        <ToolbarDivider />

        <ToolToggle
          label="Bold"
          icon={Bold}
          pressed={state.bold}
          onClick={() => chain().toggleBold().run()}
        />
        <ToolToggle
          label="Italic"
          icon={Italic}
          pressed={state.italic}
          onClick={() => chain().toggleItalic().run()}
        />
        <ToolToggle
          label="Underline"
          icon={Underline}
          pressed={state.underline}
          onClick={() => chain().toggleUnderline().run()}
        />
        <ToolToggle
          label="Strikethrough"
          icon={Strikethrough}
          pressed={state.strike}
          onClick={() => chain().toggleStrike().run()}
        />
        <ToolToggle
          label="Inline code"
          icon={Code}
          pressed={state.code}
          onClick={() => chain().toggleCode().run()}
        />

        <ToolbarDivider />

        <ToolToggle
          label="Bullet list"
          icon={List}
          pressed={state.bulletList}
          onClick={() => chain().toggleBulletList().run()}
        />
        <ToolToggle
          label="Numbered list"
          icon={ListOrdered}
          pressed={state.orderedList}
          onClick={() => chain().toggleOrderedList().run()}
        />
        <ToolToggle
          label="Checklist"
          icon={ListTodo}
          pressed={state.taskList}
          onClick={() => chain().toggleTaskList().run()}
        />
        <ToolToggle
          label="Quote"
          icon={Quote}
          pressed={state.blockquote}
          onClick={() => chain().toggleBlockquote().run()}
        />
        <ToolToggle
          label="Code block"
          icon={SquareCode}
          pressed={state.codeBlock}
          onClick={() => chain().toggleCodeBlock().run()}
        />
        <ToolToggle
          label="Divider"
          icon={Minus}
          onClick={() => chain().setHorizontalRule().run()}
        />

        <ToolbarDivider />

        <LinkControl editor={editor} active={state.link} />
        <ImageControl editor={editor} />
        <TableControl editor={editor} inTable={state.table} />
        <MathControl editor={editor} />
      </div>
    </TooltipProvider>
  );
}

function ToolbarDivider() {
  return <Separator orientation="vertical" className="mx-0.5 !h-5 shrink-0" />;
}

function ToolToggle({
  label,
  icon: Icon,
  pressed = false,
  disabled = false,
  onClick,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          size="sm"
          aria-label={label}
          pressed={pressed}
          disabled={disabled}
          onPressedChange={onClick}
          className="h-11 w-11 shrink-0 p-0 data-[state=on]:bg-accent/20 data-[state=on]:text-foreground sm:h-8 sm:w-8"
        >
          <Icon className="h-4 w-4" />
        </Toggle>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/* ── Link ─────────────────────────────────────────────────────────────── */

function LinkControl({ editor, active }: { editor: Editor; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");

  function apply() {
    const href = url.trim();
    if (!href) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: /^https?:\/\//i.test(href) ? href : `https://${href}` })
        .run();
    }
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setUrl((editor.getAttributes("link").href as string | undefined) ?? "");
      }}
    >
      <PopoverTrigger asChild>
        <Toggle
          size="sm"
          aria-label="Link"
          pressed={active}
          className="h-11 w-11 shrink-0 p-0 data-[state=on]:bg-accent/20 sm:h-8 sm:w-8"
        >
          <LinkIcon className="h-4 w-4" />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-2 p-3">
        <p className="text-xs font-medium">Link URL</p>
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          className="h-8 text-sm"
          onKeyDown={(e) => e.key === "Enter" && apply()}
          autoFocus
        />
        <div className="flex justify-end gap-2">
          {active && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-destructive"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setOpen(false);
              }}
            >
              Remove
            </Button>
          )}
          <Button size="sm" className="h-7 text-xs" onClick={apply}>
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ── Image upload → note-images bucket ────────────────────────────────── */

function ImageControl({ editor }: { editor: Editor }) {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function upload(file: File) {
    if (!user) return toast.error("Not signed in");
    if (!file.type.startsWith("image/")) return toast.error("Pick an image file");
    if (file.size > MAX_IMAGE_MB * 1024 * 1024)
      return toast.error(`Images must be under ${MAX_IMAGE_MB} MB`);

    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("note-images").upload(path, file, {
        contentType: file.type,
        cacheControl: "31536000",
      });
      if (error) throw error;
      const { data } = supabase.storage.from("note-images").getPublicUrl(path);
      editor.chain().focus().setImage({ src: data.publicUrl, alt: file.name }).run();
    } catch {
      toast.error("Image upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = "";
        }}
      />
      <ToolToggle
        label={uploading ? "Uploading…" : "Image"}
        icon={uploading ? Loader2 : ImageIcon}
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      />
    </>
  );
}

/* ── Table ────────────────────────────────────────────────────────────── */

function TableControl({ editor, inTable }: { editor: Editor; inTable: boolean }) {
  const chain = () => editor.chain().focus();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Toggle
          size="sm"
          aria-label="Table"
          pressed={inTable}
          className="h-11 w-11 shrink-0 p-0 data-[state=on]:bg-accent/20 sm:h-8 sm:w-8"
        >
          <TableIcon className="h-4 w-4" />
        </Toggle>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="text-sm">
        {!inTable ? (
          <DropdownMenuItem
            onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          >
            Insert 3 × 3 table
          </DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuItem onClick={() => chain().addRowAfter().run()}>
              Add row below
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => chain().addColumnAfter().run()}>
              Add column right
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => chain().deleteRow().run()}>
              Delete row
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => chain().deleteColumn().run()}>
              Delete column
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => chain().toggleHeaderRow().run()}>
              Toggle header row
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => chain().deleteTable().run()}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Delete table
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ── Math (KaTeX) ─────────────────────────────────────────────────────── */

function MathControl({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const [latex, setLatex] = useState("");
  const [block, setBlock] = useState(false);

  function insert() {
    const value = latex.trim();
    if (!value) return;
    if (block) editor.chain().focus().insertBlockMath({ latex: value }).run();
    else editor.chain().focus().insertInlineMath({ latex: value }).run();
    setLatex("");
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Toggle
          size="sm"
          aria-label="Math equation"
          pressed={false}
          className="h-11 w-11 shrink-0 p-0 sm:h-8 sm:w-8"
        >
          <Sigma className="h-4 w-4" />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-2 p-3">
        <p className="text-xs font-medium">LaTeX equation</p>
        <Textarea
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          placeholder={"e.g. E = mc^2  or  \\frac{a}{b}"}
          className="min-h-16 font-mono text-sm"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) insert();
          }}
        />
        <div className="flex items-center justify-between">
          <div className="flex rounded-lg bg-muted p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setBlock(false)}
              className={
                !block
                  ? "rounded-md bg-card px-2 py-1 shadow-sm"
                  : "px-2 py-1 text-muted-foreground"
              }
            >
              Inline
            </button>
            <button
              type="button"
              onClick={() => setBlock(true)}
              className={
                block ? "rounded-md bg-card px-2 py-1 shadow-sm" : "px-2 py-1 text-muted-foreground"
              }
            >
              Block
            </button>
          </div>
          <Button size="sm" className="h-7 text-xs" onClick={insert} disabled={!latex.trim()}>
            Insert
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
