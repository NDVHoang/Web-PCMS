"use client";

import { useEffect, useState } from "react";
import { FaMoon, FaSun } from "react-icons/fa";

export default function ThemeToggle() {
 
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  if (!mounted) return null;


  return (
    <button
     
    >
      
        <FaSun className="text-yellow-400 " size={28} />
    
    </button>
  );
}
