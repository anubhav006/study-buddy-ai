import { StarterKit } from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Image } from "@tiptap/extension-image";
import { Mathematics } from "@tiptap/extension-mathematics";
import { CharacterCount, Placeholder } from "@tiptap/extensions";

/**
 * Shared extension set for the notes editor and the read-only shared-note view.
 * Keeping one list guarantees stored Tiptap JSON round-trips identically everywhere.
 */
export function noteExtensions(placeholder = "Start writing, or ask the AI panel for a draft…") {
  return [
    StarterKit.configure({
      link: { openOnClick: false, autolink: true },
      heading: { levels: [1, 2, 3] },
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit.configure({ table: { resizable: true } }),
    Image.configure({ inline: false, allowBase64: false }),
    Mathematics,
    Placeholder.configure({ placeholder }),
    CharacterCount,
  ];
}
