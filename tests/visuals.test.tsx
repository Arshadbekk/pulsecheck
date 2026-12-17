// @vitest-environment jsdom
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, it, expect } from 'vitest';
import { Optical } from '../src/components/OpticalRing';
import { PhoneArt } from '../src/components/PhoneArt';
import { translator } from '../src/lib/i18n';
afterEach(cleanup);
describe('visual primitives', () => {
    it('hero does not display invented pulse', () => {
        const { container } = render(<Optical hero/>);
        expect(container.textContent).not.toMatch(/BPM|\b\d{2}\b/);
    });
    it('renders actual supplied result', () => {
        render(<Optical progress={1}>
    <strong>72</strong>
  </Optical>);
        expect(screen.getByText('72')).toBeTruthy();
    });
    it('provides accessible placement art', () => {
        render(<PhoneArt />);
        expect(screen.getByRole('img')).toBeTruthy();
    });
    it('localizes safety copy', () => expect(translator('ml')('disclaimer')).not.toBe(translator('en')('disclaimer')));
});
