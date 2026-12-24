"use client";
// Use the full `motion` component (aliased as `m`) so animation features are
// included. The lightweight `m` from motion/react requires a LazyMotion
// provider with domAnimation features; without it, elements stay stuck at
// their `initial` state (e.g. opacity: 0), leaving the landing page blank.
export { motion as m } from "motion/react";
