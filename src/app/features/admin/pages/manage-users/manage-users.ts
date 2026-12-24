
import {
  Component,
  OnInit,
  inject,
  signal,
  computed
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  AdminUsersService,
  AdminUser,
  UserRole
} from '../../services/admin-users';

@Component({
  selector: 'app-manage-users',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './manage-users.html',
  styleUrl: './manage-users.scss'
})
export class ManageUsers implements OnInit {

  private readonly adminUsersService =
    inject(AdminUsersService);

  readonly users = signal<AdminUser[]>([]);

  readonly loading = signal(false);
  readonly savingUserId = signal('');

  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly totalCount = signal(0);
  readonly page = signal(1);

  readonly pageSize = 10;

  readonly totalPages = computed(() =>
    Math.max(
      1,
      Math.ceil(this.totalCount() / this.pageSize)
    )
  );

  search = '';
  selectedRole = 'All';

  readonly roles: UserRole[] = [
    'Customer',
    'Seller',
    'Admin'
  ];

  readonly selectedRoles =
    signal<Record<string, UserRole>>({});

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {

    this.loading.set(true);
    this.errorMessage.set('');

    this.adminUsersService.getUsers(
      this.search,
      this.selectedRole,
      this.page(),
      this.pageSize
    ).subscribe({

      next: response => {

        this.users.set(response.items ?? []);
        this.totalCount.set(response.totalCount ?? 0);

        const roleMap: Record<string, UserRole> = {};

        for (const user of this.users()) {
          roleMap[user.id] = user.role;
        }

        this.selectedRoles.set(roleMap);
        this.loading.set(false);
      },

      error: error => {

        this.errorMessage.set(
          error.error?.message ??
          'Unable to load users.'
        );

        this.loading.set(false);
      }
    });
  }

  applyFilters(): void {
    this.page.set(1);
    this.successMessage.set('');
    this.loadUsers();
  }

  changeRole(
    userId: string,
    role: UserRole
  ): void {

    this.selectedRoles.update(current => ({
      ...current,
      [userId]: role
    }));
  }

  saveRole(user: AdminUser): void {

    const role = this.selectedRoles()[user.id];

    if (!role || role === user.role) {
      return;
    }

    if (!confirm(
      `Change ${user.email} from ${user.role} to ${role}?`
    )) {
      return;
    }

    this.savingUserId.set(user.id);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.adminUsersService.updateRole(
      user.id,
      role
    ).subscribe({

      next: response => {

        this.users.update(users =>
          users.map(item =>
            item.id === user.id
              ? response.user
              : item
          )
        );

        this.successMessage.set(response.message);
        this.savingUserId.set('');

        this.loadUsers();
      },

      error: error => {

        this.errorMessage.set(
          error.error?.message ??
          'Unable to update user role.'
        );

        this.savingUserId.set('');
      }
    });
  }

  previousPage(): void {

    if (this.page() > 1) {
      this.page.update(value => value - 1);
      this.loadUsers();
    }
  }

  nextPage(): void {

    if (this.page() < this.totalPages()) {
      this.page.update(value => value + 1);
      this.loadUsers();
    }
  }

  isRoleProtected(user: AdminUser): boolean {
    return !user.isActive ||
      user.role === 'Admin' ||
      user.role === 'Seller';
  }

  getInitial(name: string): string {
    return name?.trim().charAt(0).toUpperCase() || 'U';
  }
}
