import { useEffect, useState } from "react";

export function useTimer(endsAt) {
  const compute = () => {
    if (!endsAt) return 0;
    return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  };
  const [remaining, setRemaining] = useState(compute);

  useEffect(() => {
    if (!endsAt) {
      setRemaining(0);
      return;
    }
    setRemaining(compute());
    const id = setInterval(() => setRemaining(compute()), 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);

  return remaining;
}
