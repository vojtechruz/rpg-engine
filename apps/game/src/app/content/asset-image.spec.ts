import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AssetImage } from './asset-image';
import { assetUrl } from './assets';

@Component({
  imports: [AssetImage],
  template: `<app-asset-image class="image-frame" [src]="src()" alt="The hall" [label]="src() ?? 'no image'"><button class="hotspot">?</button></app-asset-image>`,
})
class Host {
  readonly src = signal<string | undefined>(undefined);
}

describe('assetUrl', () => {
  it('joins the declaring folder under content/ with the relative path', () => {
    expect(assetUrl('universes/alpha', 'images/portraits/portrait-a.png')).toBe('content/universes/alpha/images/portraits/portrait-a.png');
  });

  it('is undefined without a folder or a path', () => {
    expect(assetUrl(undefined, 'images/a.png')).toBeUndefined();
    expect(assetUrl('universes/alpha', undefined)).toBeUndefined();
  });
});

describe('AssetImage', () => {
  function render() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('app-asset-image') as HTMLElement;
    return { fixture, box, host: fixture.componentInstance };
  }

  it('is the dashed placeholder with the label while there is no image, and keeps its children', () => {
    const { box } = render();
    expect(box.classList.contains('placeholder')).toBe(true);
    expect(box.querySelector('img')).toBeNull();
    expect(box.querySelector('.corner')?.textContent?.trim()).toBe('no image');
    expect(box.querySelector('.hotspot')).not.toBeNull();
  });

  it('shows the image once there is one', () => {
    const { fixture, box, host } = render();
    host.src.set('content/universes/alpha/images/a.png');
    fixture.detectChanges();
    const img = box.querySelector('img');
    expect(img?.getAttribute('src')).toBe('content/universes/alpha/images/a.png');
    expect(img?.getAttribute('alt')).toBe('The hall');
    expect(box.classList.contains('placeholder')).toBe(false);
  });

  it('falls back to the placeholder with the path when the file does not load, and tries a new path', () => {
    const { fixture, box, host } = render();
    host.src.set('content/universes/alpha/images/missing.png');
    fixture.detectChanges();
    box.querySelector('img')?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(box.querySelector('img')).toBeNull();
    expect(box.classList.contains('placeholder')).toBe(true);
    expect(box.querySelector('.corner')?.textContent?.trim()).toBe('content/universes/alpha/images/missing.png');
    host.src.set('content/universes/alpha/images/other.png');
    fixture.detectChanges();
    expect(box.querySelector('img')).not.toBeNull();
  });
});
