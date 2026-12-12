
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface HelpFaq {
  category: string;
  question: string;
  answer: string;
}

@Component({
  selector: 'app-help-support',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './help-support.html',
  styleUrls: ['./help-support.scss']
})
export class HelpSupportComponent {

  searchTerm = '';
  selectedCategory = 'All';
  expandedQuestion: string | null = null;

  readonly categories = [
    'All',
    'Orders',
    'Payments',
    'Shipping',
    'Returns',
    'Account'
  ];

  readonly faqs: HelpFaq[] = [
    {
      category: 'Orders',
      question: 'How can I check my order status?',
      answer: 'Sign in to your ShopSphere account and open your orders section. Select an order to review its available status and order details.'
    },
    {
      category: 'Orders',
      question: 'Where can I find my order number?',
      answer: 'Your order number is available in your order details and order confirmation information. Keep it handy when requesting assistance.'
    },
    {
      category: 'Orders',
      question: 'Can I cancel an order?',
      answer: 'Cancellation depends on the order processing status. Contact ShopSphere support as soon as possible with your order number.'
    },
    {
      category: 'Payments',
      question: 'Which payment methods are supported?',
      answer: 'ShopSphere uses Stripe for secure online payment processing. Available payment methods are displayed during checkout.'
    },
    {
      category: 'Payments',
      question: 'My payment was successful, but my order is pending.',
      answer: 'Payment confirmation can take a little time to update. Check your order details before attempting another payment. Contact support if the status remains unchanged.'
    },
    {
      category: 'Payments',
      question: 'Is my payment information secure?',
      answer: 'ShopSphere uses Stripe for payment processing. Your payment is handled through Stripe rather than storing your full card details in the ShopSphere application.'
    },
    {
      category: 'Shipping',
      question: 'How can I track my shipment?',
      answer: 'Check your order details for available shipping and tracking information. Tracking information will only appear when it has been provided.'
    },
    {
      category: 'Shipping',
      question: 'What should I do if my order is delayed?',
      answer: 'Review your latest order status and available tracking details. Contact ShopSphere support with your order number if you need further assistance.'
    },
    {
      category: 'Returns',
      question: 'How do I request a return?',
      answer: 'Contact ShopSphere support with your order number and the reason for your request. Return eligibility is subject to the applicable ShopSphere return policy.'
    },
    {
      category: 'Returns',
      question: 'How can I check my refund status?',
      answer: 'Refund processing depends on the order and payment status. Keep your order number and payment confirmation available when requesting an update.'
    },
    {
      category: 'Account',
      question: 'How do I update my account details?',
      answer: 'Sign in to your ShopSphere account and look for the account or profile section to review the available profile management options.'
    },
    {
      category: 'Account',
      question: 'What should I do if I cannot sign in?',
      answer: 'Check your email address and password, then try again. If you still cannot access your account, use the available account recovery option or contact support.'
    }
  ];

  get filteredFaqs(): HelpFaq[] {
    const term = this.searchTerm.trim().toLowerCase();

    return this.faqs.filter(faq => {
      const matchesCategory =
        this.selectedCategory === 'All' ||
        faq.category === this.selectedCategory;

      const matchesSearch =
        !term ||
        faq.question.toLowerCase().includes(term) ||
        faq.answer.toLowerCase().includes(term) ||
        faq.category.toLowerCase().includes(term);

      return matchesCategory && matchesSearch;
    });
  }

  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.expandedQuestion = null;
  }

  toggleFaq(question: string): void {
    this.expandedQuestion =
      this.expandedQuestion === question ? null : question;
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.selectedCategory = 'All';
    this.expandedQuestion = null;
  }

  trackByQuestion(index: number, faq: HelpFaq): string {
    return faq.question;
  }
}
