import Link from 'next/link';
import './globals.css';

export default function Home() {
  return (
    <div className="page">
      {/* Navigation */}
      <nav className="nav">
        <div className="container nav-content">
          <Link href="/" className="nav-logo">
            👁️ Cyclops Vision
          </Link>
          <div className="nav-links">
            <Link href="/instructor" className="btn btn-secondary">
              Instructor
            </Link>
            <Link href="/learner" className="btn btn-primary">
              Start Learning
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="hero container">
        <h1>AI-Powered Visual Instruction</h1>
        <p>
          Create lessons in minutes. Learn with real-time AI guidance.
          Your personal AI Teacher watches, guides, and helps you master any skill.
        </p>
        <div className="hero-buttons">
          <Link href="/instructor" className="btn btn-secondary btn-large">
            📚 Create a Lesson
          </Link>
          <Link href="/learner" className="btn btn-primary btn-large">
            🎯 Start Learning
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="container">
        <div className="features">
          <div className="card">
            <div className="feature-icon">📹</div>
            <h3 className="feature-title">Upload Demonstrations</h3>
            <p className="feature-description">
              Instructors upload video demonstrations and step-by-step context
              to create an AI Teacher.
            </p>
          </div>

          <div className="card">
            <div className="feature-icon">🤖</div>
            <h3 className="feature-title">Real-Time Analysis</h3>
            <p className="feature-description">
              Gemini Vision AI watches your live video and understands
              what you&apos;re doing.
            </p>
          </div>

          <div className="card">
            <div className="feature-icon">🎯</div>
            <h3 className="feature-title">Guided Learning</h3>
            <p className="feature-description">
              Receive on-screen instructions, visual cues, and audio feedback
              as you perform the task.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ marginTop: 'auto', padding: '2rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-muted)' }}>
          Cyclops Vision POC • Built with Next.js + Gemini Vision
        </p>
      </footer>
    </div>
  );
}
