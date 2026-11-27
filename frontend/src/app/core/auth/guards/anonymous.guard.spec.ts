import { TestBed } from '@angular/core/testing';
import { Route, UrlSegment } from '@angular/router';
import { AuthService } from '../auth.service';
import { anonymousMatch } from './anonymous.guard';

describe('anonymousMatch', () => {
  function run(authenticated: boolean): unknown {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { isAuthenticated: () => authenticated } }]
    });
    return TestBed.runInInjectionContext(() => anonymousMatch({} as Route, [] as UrlSegment[]));
  }

  it('matches when nobody is signed in', () => {
    expect(run(false)).toBeTrue();
  });

  it('does not match for a signed-in user', () => {
    expect(run(true)).toBeFalse();
  });
});
