/*
 * ExtremaduraStats
 * Copyright (C) 2026 Gonzalo Suárez Barrientos <suarezbarrientosgonzalo@gmail.com>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */
import { useState, useEffect } from "react";
import { FaChevronUp } from "react-icons/fa6";
import "./BackToTop.css";

export default function BackToTop({ threshold = 300 }) {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onScroll = () => setVisible(window.scrollY > threshold);
        onScroll(); // estado inicial
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [threshold]);

    const scrollToTop = () => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    };

    return (
        <button
            type="button"
            className={`back-to-top ${visible ? "show" : ""} flex items-center justify-center bg-secondary text-white rounded-lg hover:bg-primary`}
            onClick={scrollToTop}
            aria-label="Volver arriba"
            tabIndex={visible ? 0 : -1}
        >
            <FaChevronUp size="1.5rem" aria-hidden="true" />
        </button>
    );
}
