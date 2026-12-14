import { useState, useEffect } from "react";
import Link from "next/link";

const TabbedMovieCarousel = ({ sections }) => {
  const nonEmptySections = sections.filter(
    (s) => s.movies && s.movies.length > 0,
  );

  const [activeTab, setActiveTab] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (nonEmptySections.length === 0) return;
    const currentMovies = nonEmptySections[activeTab]?.movies || [];
    if (currentMovies.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % currentMovies.length);
    }, 12000);
    return () => clearInterval(interval);
  }, [activeTab, nonEmptySections]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [activeTab]);

  if (nonEmptySections.length === 0) return null;

  const currentSection = nonEmptySections[activeTab];
  const currentMovies = currentSection.movies;
  const currentMovie = currentMovies[currentIndex];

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
      {/* Tbas */}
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
      <div
        className="position-relative"
        style={{ maxWidth: "900px", margin: "0 auto" }}
      >
        <div className="card bg-dark text-white">
          <div className="row g-0">
            <div className="col-md-4">
              <img
                src={currentMovie.Poster}
                alt={currentMovie.Title}
                className="img-fluid rounded-start"
                style={{
                  height: "100%",
                  objectFit: "cover",
                  minHeight: "400px",
                }}
              />
            </div>
            <div className="col-md-8">
              <div className="card-body d-flex flex-column h-100">
                <h3 className="card-title">{currentMovie.Title}</h3>
                <p className="text-light small mb-2">
                  {currentMovie.Year} · {currentMovie.Runtime} ·{" "}
                  {currentMovie.Genre}
                </p>
                <p className="card-text">{currentMovie.Plot}</p>
                {currentMovie.averageRating > 0 && (
                  <p className="text-warning">
                    {"★".repeat(Math.round(currentMovie.averageRating))}
                    {"☆".repeat(
                      5 - Math.round(currentMovie.averageRating),
                    )}{" "}
                    {Number(currentMovie.averageRating).toFixed(1)} (
                    {currentMovie.reviewCount})
                  </p>
                )}
                <Link
                  href={`/watch/${currentMovie.imdbID || currentMovie.movieId}`}
                  className="btn btn-danger mt-auto align-self-start"
                >
                  Watch Now
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Arrows */}
        {currentMovies.length > 1 && (
          <>
            <button
              onClick={goPrev}
              className="btn btn-dark position-absolute top-50 start-0 translate-middle-y ms-2"
              style={{ opacity: 0.8, zIndex: 10 }}
            >
              ‹
            </button>
            <button
              onClick={goNext}
              className="btn btn-dark position-absolute top-50 end-0 translate-middle-y me-2"
              style={{ opacity: 0.8, zIndex: 10 }}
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
