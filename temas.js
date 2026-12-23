// Los 11 temas: nombre, color de la casilla e icono (trazos en una rejilla de 24×24).
(function (raiz) {
  const TEMAS = [
    { id: "historia", nombre: "Historia", color: "#d39a55", icono: "M3 9l9-6 9 6zM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18" },
    { id: "ciencia", nombre: "Ciencia", color: "#52c065", icono: "M9 3h6M10 3v6l-6 10a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2l-6-10V3M7 15h10" },
    { id: "tecnologia", nombre: "Tecnología y mundo digital", color: "#3fc3da", icono: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" },
    { id: "musica", nombre: "Música", color: "#f27bb8", icono: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" },
    { id: "cine", nombre: "Cine y televisión", color: "#f5cb2e", icono: "M3 10h18v11H3zM3 10l1-5 17-2 .5 4zM9 4.500l2 4M15 3.700l2 4" },
    { id: "deportes", nombre: "Deportes", color: "#f7893b", icono: "M7 3h10v7a5 5 0 0 1-10 0zM7 5H3c0 4 1.500 6 4 6M17 5h4c0 4-1.500 6-4 6M12 15v5M8 21h8" },
    { id: "geografia", nombre: "Geografía", color: "#6a9cf5", icono: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18" },
    { id: "arte", nombre: "Arte y literatura", color: "#b592f2", icono: "M20 3C11 4 7 9 6 16l-3 5M6 16c8 1 13-4 14-13M9 13l6-5" },
    { id: "videojuegos", nombre: "Videojuegos", color: "#b4dc3a", icono: "M7 7h10a5 5 0 0 1 5 6l-1 4a2.500 2.500 0 0 1-4.500 1L15 16H9l-1.500 2A2.500 2.500 0 0 1 3 17l-1-4a5 5 0 0 1 5-6zM8 10v4M6 12h4M16 11v.1M18 13v.1" },
    { id: "gastronomia", nombre: "Gastronomía", color: "#f26d63", icono: "M6 3v18M3 3v5a3 3 0 0 0 6 0V3M18 21V3c-4 2-5 7-4 11h4" },
    { id: "mitologia", nombre: "Mitología y folclore", color: "#cdd3e6", icono: "M12 21V6M5 3v5a7 5 0 0 0 14 0V3M3 6l2-3 2 3M17 6l2-3 2 3M10 6l2-3 2 3M9 17h6" },
  ];
  raiz.TEMAS = TEMAS;
  if (typeof module !== "undefined") module.exports = TEMAS;
})(globalThis);
