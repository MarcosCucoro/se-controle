/* tslint:disable:no-unused-variable */

import { TestBed, async, inject } from '@angular/core/testing';
import { CustomThemeService } from './custom-theme.service';

describe('Service: CustomTheme', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CustomThemeService]
    });
  });

  it('should ...', inject([CustomThemeService], (service: CustomThemeService) => {
    expect(service).toBeTruthy();
  }));
});
