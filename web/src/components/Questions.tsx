"use client";

import { use, useState } from "react";
import { browser } from "react-dom";
import { api } from "@/lib/api";
import { getCounted, getWished, saveCounted, saveWished } from "@/lib/session";
import { Button, Card } from "./ui";

/**
 * What we'd like to know from people who have finished a match, one question at
 * a time and each of them once: if they want a printed edition, and if they
 * may be counted. Both answers are as easy to give.
 */
export function Questions({ className = "" }: { className?: string }) {
  const [wished, setWished] = useState(getWished);
  const [counted, setCounted] = useState(getCounted);
  const [asked] = useState(!wished || counted === null);
  if (!asked) return null;

  const wish = (wants: boolean) => {
    // Nobody has to wait for it or hear that it went wrong.
    api.wish(wants).catch(() => {});
    saveWished();
    setWished(true);
  };
  const count = (yes: boolean) => {
    saveCounted(yes);
    setCounted(yes);
  };
  if (!wished) {
    return (
      <Question
        className={className}
        title="Want it on your table?"
        text="Cards, boards and dice in a real box. It isn’t for sale, but your answer helps decide if it should be."
        yes="I’d want one"
        no="Not for me"
        onAnswer={wish}
      />
    );
  }
  if (counted === null) {
    return <Question className={className} title="May we count you?" text={COUNTING} yes="Count me" no="No, thanks" onAnswer={count} />;
  }
  return (
    <Card className={`text-center font-bold ${className}`}>
      <p role="status">Thanks for playing!</p>
    </Card>
  );
}

const COUNTING = "A random number in your browser would tell us how many people play and come back. It doesn’t say who you are, and you can change your mind on the credits page.";

function Question({ title, text, yes, no, onAnswer, className }: { title: string; text: string; yes: string; no: string; onAnswer: (yes: boolean) => void; className: string }) {
  return (
    <Card className={`flex flex-col gap-3 text-center ${className}`}>
      <div>
        <h2 className="font-title text-xl">{title}</h2>
        <p className="mt-1 text-sm font-semibold">{text}</p>
      </div>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => onAnswer(false)} className="flex-1">
          {no}
        </Button>
        <Button variant="secondary" onClick={() => onAnswer(true)} className="flex-1">
          {yes}
        </Button>
      </div>
    </Card>
  );
}

/** Changes the answer to being counted, at any time. */
export function CountSwitch() {
  use(browser("Reads the answer from localStorage."));
  const [counted, setCounted] = useState(() => getCounted() === true);
  return (
    <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 font-extrabold">
      <input
        type="checkbox"
        checked={counted}
        onChange={(e) => {
          saveCounted(e.target.checked);
          setCounted(e.target.checked);
        }}
        className="size-5 accent-accent"
      />
      Count me as a player
    </label>
  );
}
