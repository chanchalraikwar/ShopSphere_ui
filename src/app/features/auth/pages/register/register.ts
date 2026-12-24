

import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { AuthService } from '../../services/auth.service';

function passwordMatchValidator(
  control: AbstractControl
): ValidationErrors | null {

  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;

  if (!password || !confirmPassword) {
    return null;
  }

  return password === confirmPassword
    ? null
    : { passwordMismatch: true };
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.scss'
})
export class Register {

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly registerForm = this.fb.nonNullable.group(
    {
      displayName: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100)
      ]],

      email: ['', [
        Validators.required,
        Validators.email
      ]],

      password: ['', [
        Validators.required,
        Validators.minLength(8)
      ]],

      confirmPassword: ['', [
        Validators.required
      ]]
    },
    {
      validators: passwordMatchValidator
    }
  );

  onSubmit(): void {

    this.errorMessage.set('');
    this.successMessage.set('');

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);

    const { displayName, email, password } =
      this.registerForm.getRawValue();

    this.authService.register({
      displayName,
      email,
      password
    }).subscribe({

      next: () => {
        this.loading.set(false);
        this.successMessage.set('Account created successfully!');

        this.router.navigate(['/products']);
      },

      error: (error: HttpErrorResponse) => {
        this.loading.set(false);

        if (error.status === 409) {
          this.errorMessage.set(
            'This email address is already registered.'
          );
        } else if (error.status === 400) {
          this.errorMessage.set(
            'Please check your registration details.'
          );
        } else if (error.status === 0) {
          this.errorMessage.set(
            'Unable to connect to the server.'
          );
        } else {
          this.errorMessage.set(
            error.error?.message || 'Registration failed. Please try again.'
          );
        }

        console.error('Registration error:', error);
      }
    });
  }
}
