"use client";

import { useEffect, useState } from "react";

export function Today() {
  const [date, setDate] = useState("");
  useEffect(() => {
    const format = new Intl.DateTimeFormat("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const update = () => setDate(format.format(new Date()));
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, []);

  return <span className="first-letter:uppercase block">{date}</span>;
}
