import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs/operators';

interface ContactForm {
  name: string;
  email: string;
  subject: string;
  message: string;
}

interface ContactResponse {
  success: boolean;
  message: string;
}

@Component({
  selector: 'app-contact-us',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contact-us.html',
  styleUrls: ['./contact-us.scss']
})
export class ContactUsComponent {

  private readonly apiBaseUrl =
    typeof window !== 'undefined' &&
    window.location.hostname === 'localhost'
      ? 'http://localhost:5080'
      : 'https://shopsphere-api-ko8x.onrender.com';

  form: ContactForm = this.emptyForm();

  isSubmitting = false;
  successMessage = '';
  errorMessage = '';

  constructor(private http: HttpClient) {}

  private emptyForm(): ContactForm {
    return {
      name: '',
      email: '',
      subject: '',
      message: ''
    };
  }

  submit(contactForm: NgForm): void {

    if (contactForm.invalid || this.isSubmitting) {
      contactForm.form.markAllAsTouched();
      return;
    }

    this.successMessage = '';
    this.errorMessage = '';
    this.isSubmitting = true;

    this.http.post<ContactResponse>(
      `${this.apiBaseUrl}/api/contact`,
      this.form
    )
    .pipe(
      finalize(() => {
        this.isSubmitting = false;
      })
    )
    .subscribe({
      next: response => {

        this.successMessage = response.message;

        this.form = this.emptyForm();
        contactForm.resetForm(this.form);
      },

      error: error => {

        this.errorMessage =
          error?.error?.message ||
          'Unable to send your message. Please try again later.';
      }
    });
  }

}