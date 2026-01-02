import "../css/StickerPicker.css";
import { useState } from "react";
import { Grid } from "@giphy/react-components";
import { GiphyFetch } from "@giphy/js-fetch-api";

const gf = new GiphyFetch("GHwaIR0vKRKmv2Y9HNPyF7PzhvycASTh");

type Props = {
  onSelect: (url: string) => void;
};

const STICKER_CATEGORIES = [
  { key: "hello", label: "Hello" },
  { key: "good morning", label: "Buổi sáng" },
  { key: "haha", label: "Haha" },
  { key: "love", label: "Love" },
  { key: "sad", label: "Buồn" },
  { key: "angry", label: "Giận" },
];

export default function StickerPicker({ onSelect }: Props) {
  const [category, setCategory] = useState("hello");

  return (
    <div className="sticker-wrapper">
      {/* CATEGORY BAR */}
      <div className="sticker-categories">
        {STICKER_CATEGORIES.map((c) => (
          <button
            key={c.key}
            className={category === c.key ? "active" : ""}
            onClick={() => setCategory(c.key)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* STICKER GRID */}
      <Grid
        key={category} 
        width={300}
        columns={3}
        fetchGifs={(offset) =>
          gf.search(category, {
            offset,
            limit: 9,
            type: "stickers",
          })
        }
        onGifClick={(gif, e) => {
          e.preventDefault();
          onSelect(gif.images.original.url);
        }}
      />
    </div>
  );
}
