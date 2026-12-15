import { useState, useEffect } from "react";
import MovieCard from "./movieCard";

const TabbedMovieCarousel = ({ sections }) => {
  const nonEmptySections = sections.filter(
    (s) => s.movies && s.movies.length > 0,
  );

  const [activeTab, setActiveTab] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);

  const currentSection = nonEmptySections[activeTab];
  const currentMovies = currentSection?.movies || [];
  const currentMovie = currentMovies[currentIndex];

  useEffect(() => {
    if (currentMovies.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % currentMovies.length);
    }, 12000);
    return () => clearInterval(interval);
  }, [activeTab, currentMovies.length]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [activeTab]);

  if (nonEmptySections.length === 0) return null;

  const goPrev = () => {
    setCurrentIndex(
      (prev) => (prev - 1 + currentMovies.length) % currentMovies.length,
    );
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev + 1) % currentMovies.length);
  };

  return (
    <div className="container py-4">
      {/* Tabs */}
      <ul className="nav nav-tabs mb-3">
        {nonEmptySections.map((section, index) => (
          <li className="nav-item" key={section.title}>
            <button
              className={`nav-link ${activeTab === index ? "active" : ""}`}
              onClick={() => setActiveTab(index)}
            >
              {section.title}
            </button>
          </li>
        ))}
      </ul>

      {/* Carousel */}
      <div className="position-relative mx-auto" style={{ maxWidth: "400px" }}>
        <MovieCard movie={currentMovie} />

        {/* Arrows */}
        {currentMovies.length > 1 && (
          <>
            <button
              onClick={goPrev}
              className="btn btn-dark position-absolute top-50 start-0 translate-middle-y"
              style={{ opacity: 0.8, zIndex: 10, marginLeft: "-50px" }}
            >
              ‹
            </button>
            <button
              onClick={goNext}
              className="btn btn-dark position-absolute top-50 end-0 translate-middle-y"
              style={{ opacity: 0.8, zIndex: 10, marginRight: "-50px" }}
            >
              ›
            </button>
          </>
        )}

        {/* Indicators */}
        {currentMovies.length > 1 && (
          <div className="d-flex justify-content-center gap-2 mt-3">
            {currentMovies.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`btn btn-sm rounded-circle ${
                  index === currentIndex
                    ? "btn-danger"
                    : "btn-outline-secondary"
                }`}
                style={{ width: "12px", height: "12px", padding: 0 }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TabbedMovieCarousel;
