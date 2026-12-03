const ext = {"image/jpeg":"jpg", "image/png":"png", "image/webp":"webp"};
export async function validatePhoto(file) {
  if (!ext[file.type] || file.size < 12 || file.size > 5242880)
    throw Error("Use a JPEG, PNG or WebP photo up to 5 MB.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer()),
    head = Array.from(bytes)
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("");
  const proper =
    file.type === "image/jpeg"
      ? head.startsWith("ffd8ff")
      : file.type === "image/png"
        ? head.startsWith("89504e470d0a1a0a")
        : head.startsWith("52494646") && head.slice(16, 24) === "57454250";
  if (!proper) throw Error("The photograph does not match its file type.");
}
