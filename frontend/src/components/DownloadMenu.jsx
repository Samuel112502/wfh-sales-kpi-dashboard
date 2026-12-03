import React, { useEffect, useRef, useState } from "react";

// A "Download" button that opens a small menu of file formats.
export default function DownloadMenu({ disabled, onCsv, onExcel }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  // While open, close on a click outside the menu or on the Escape key.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (!menuRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (action) => {
    setOpen(false);
    action();
  };

  return (
    <div className="download-menu" ref={menuRef}>
      <button
        onClick={() => setOpen(!open)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <DownloadIcon /> Download ▾
      </button>
      {open && (
        <div className="download-options" role="menu">
          <button role="menuitem" onClick={() => choose(onCsv)}>
            CSV (.csv)
          </button>
          <button role="menuitem" onClick={() => choose(onExcel)}>
            Excel (.xlsx)
          </button>
        </div>
      )}
    </div>
  );
}

// Arrow-into-tray icon, drawn with SVG so no icon library is needed.
function DownloadIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}