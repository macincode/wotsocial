import { Link } from 'react-router-dom';

const GITHUB_URL = 'https://github.com/LeninPrakash41/wotsocial';

export function Footer() {
  return (
    <footer className="lp-footer">
      <div className="lp-container grid gap-5 py-8 md:grid-cols-[1.5fr_1.2fr_1.2fr_1.2fr]">
        <div className="space-y-3">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center">
              <span className="text-accent-contrast font-serif font-bold text-lg">W</span>
            </div>
            <span className="font-serif text-lg tracking-tight text-ink">WotSocial</span>
          </Link>
          <p className="text-sm text-ink-2 leading-relaxed max-w-xs">
            Automate your social media marketing with AI.
          </p>
        </div>

        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-3">Product</div>
          <div className="mt-2 flex flex-col gap-3 text-sm">
            <a href="/#features" className="text-ink-2 hover:text-ink">Features</a>
            <a href="/#workflow" className="text-ink-2 hover:text-ink">Workflow</a>
            <a href="/#connectors" className="text-ink-2 hover:text-ink">Connectors</a>
            <a href="/#faq" className="text-ink-2 hover:text-ink">FAQ</a>
            <Link to="/login" className="text-ink-2 hover:text-ink">Sign in</Link>
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-3">Legal</div>
          <div className="mt-2 flex flex-col gap-3 text-sm">
            <Link to="/privacy" className="text-ink-2 hover:text-ink">Privacy Policy</Link>
            <Link to="/terms" className="text-ink-2 hover:text-ink">Terms of Service</Link>
            <Link to="/refund" className="text-ink-2 hover:text-ink">Cancellation & Refund</Link>
            <Link to="/cookies" className="text-ink-2 hover:text-ink">Cookie Policy</Link>
            <Link to="/data-deletion" className="text-ink-2 hover:text-ink">Data Deletion</Link>
            <Link to="/acceptable-use" className="text-ink-2 hover:text-ink">Acceptable Use Policy</Link>
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-3">Resources</div>
          <div className="mt-2 flex flex-col gap-3 text-sm">
            <Link to="/docs" className="text-ink-2 hover:text-ink">Docs</Link>
            <a href={GITHUB_URL} className="text-ink-2 hover:text-ink" target="_blank" rel="noreferrer">Github</a>
            <Link to="/changelog" className="text-ink-2 hover:text-ink">Changelog</Link>
            <Link to="/contact" className="text-ink-2 hover:text-ink">Contact/Support</Link>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="lp-container py-5 text-xs text-ink-3">
          © {new Date().getFullYear()} WotSocial
        </div>
      </div>
    </footer>
  );
}

export default Footer;
