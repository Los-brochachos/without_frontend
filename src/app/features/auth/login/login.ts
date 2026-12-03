import { Location } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators} from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { InputPasswordModule } from 'primeng/inputpassword';
import { ButtonDirective } from 'primeng/button';
import { LabelModule } from 'primeng/label';
import { Router, RouterLink } from '@angular/router';
import { homeForRole } from '../../../core/auth/access';
import { Auth } from '../../../core/auth/auth';
import { AuthRequest } from '../../../core/auth/auth.models';
import { switchMap, finalize } from 'rxjs';
import { TraducirPipe } from '../../../core/i18n/idioma';

@Component({
  imports: [TraducirPipe, 
    ReactiveFormsModule,
    InputTextModule,
    InputPasswordModule,
    ButtonDirective,
    LabelModule,
    RouterLink
  ],
  selector: 'app-login',
  styles: ``,
  templateUrl: './login.html',
})
export class Login {
  readonly claveActualizada = !!(inject(Location).getState() as { claveActualizada?: boolean }).claveActualizada;

  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  readonly loading = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.formBuilder.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    contraseña: ['', [Validators.required]]
  });

  login() {
    if (this.loading()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    const request:AuthRequest = this.form.getRawValue();

    this.auth.getCsrf().pipe(
      switchMap(()=>this.auth.login(request)),
      switchMap(() => this.auth.cargarUsuario()),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next:(usuario) =>{
        void this.router.navigateByUrl(homeForRole(usuario.rol));
      },
      error: (error)=>{
        this.errorMessage.set(error.status === 0 ? 'No se pudo conectar con el backend.' : error.status === 429 ? error.error?.message || 'Demasiados intentos. Espera unos minutos.'
          : error.status === 401 ? 'Correo o contraseña incorrectos.' : 'No se pudo iniciar sesión. Inténtalo nuevamente.');
      }
    })
  }
}
