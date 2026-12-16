import { describe, expect, it } from 'vitest';
import { matchPath, redirectFor, resolve } from '../../src/routes.js';

const user = { uid: 'u1', name: 'Mariam', lang: 'fr' };

describe('matchPath', () => {
  it('matches static and parameter segments', () => {
    expect(matchPath('/home', '/home')).toEqual({});
    expect(matchPath('/home', '/home/')).toEqual({});
    expect(matchPath('/circle/:code', '/circle/K7M2')).toEqual({ code: 'K7M2' });
    expect(matchPath('/circle/:code/session', '/circle/K7M2/session')).toEqual({ code: 'K7M2' });
    expect(matchPath('/', '/')).toEqual({});
  });
  it('rejects different shapes', () => {
    expect(matchPath('/circle/:code', '/circle')).toBeNull();
    expect(matchPath('/circle/:code', '/circle/K7M2/session')).toBeNull();
    expect(matchPath('/home', '/week')).toBeNull();
    expect(matchPath('/circle/:code', '/circle/%E0%A4%A')).toBeNull();
  });
});

describe('resolve', () => {
  it('finds every route by name', () => {
    expect(resolve('/').route.name).toBe('landing');
    expect(resolve('/start').route.name).toBe('start');
    expect(resolve('/goals').route.name).toBe('goals');
    expect(resolve('/home').route.name).toBe('home');
    expect(resolve('/circle/K7M2').route.name).toBe('circle');
    expect(resolve('/circle/K7M2/session').route.name).toBe('session');
    expect(resolve('/week').route.name).toBe('week');
    expect(resolve('/settings').route.name).toBe('settings');
    expect(resolve('/how').route.name).toBe('how');
    expect(resolve('/nope')).toBeNull();
  });
  it('shows the tab bar on the brief\'s pages only', () => {
    const tabbed = ['/home', '/circle/K7M2', '/week', '/settings', '/how'];
    const bare = ['/', '/start', '/goals', '/circle/K7M2/session'];
    for (const p of tabbed) expect(resolve(p).route.tab, p).toBeTruthy();
    for (const p of bare) expect(resolve(p).route.tab, p).toBeFalsy();
  });
});

describe('redirectFor', () => {
  it('sends a visitor with no saved user from any app route to /start', () => {
    for (const p of ['/goals', '/home', '/circle/K7M2', '/circle/K7M2/session', '/week', '/settings', '/how']) {
      expect(redirectFor(p, '', null), p).toBe('/start');
    }
  });
  it('lets a visitor with no saved user see the landing, /start and the demo week', () => {
    expect(redirectFor('/', '', null)).toBeNull();
    expect(redirectFor('/start', '', null)).toBeNull();
    expect(redirectFor('/week', '?demo=1', null)).toBeNull();
    expect(redirectFor('/week', '?demo=0', null)).toBe('/start');
  });
  it('sends a saved user from /start to /home and leaves them everywhere else', () => {
    expect(redirectFor('/start', '', user)).toBe('/home');
    for (const p of ['/', '/goals', '/home', '/circle/K7M2', '/circle/K7M2/session', '/week', '/settings', '/how']) {
      expect(redirectFor(p, '', user), p).toBeNull();
    }
  });
  it('sends unknown paths to the landing', () => {
    expect(redirectFor('/nope', '', user)).toBe('/');
    expect(redirectFor('/circle', '', null)).toBe('/');
  });
});
