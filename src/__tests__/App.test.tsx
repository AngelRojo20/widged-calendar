import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';

describe('Lumina Calendar Widget App', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('supports creating, completing, editing, and deleting events with persistence', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    // Crea un pendiente en el día seleccionado
    await user.click(screen.getByRole('button', { name: /Nuevo/i }));
    await user.type(screen.getByLabelText('Título'), 'Preparar presentación');
    await user.type(screen.getByLabelText('Notas breves'), 'Revisar métricas');
    await user.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(screen.getByText('Preparar presentación')).toBeInTheDocument();
    expect(screen.getByText('Revisar métricas')).toBeInTheDocument();

    // Marca el pendiente como completado
    const checkBtn = screen.getByRole('button', {
      name: /Marcar Preparar presentación como completado/i,
    });
    await user.click(checkBtn);
    expect(
      screen.getByRole('button', {
        name: /Marcar Preparar presentación como pendiente/i,
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Edita el pendiente existente
    await user.click(
      screen.getByRole('button', { name: /Editar Preparar presentación/i }),
    );
    const titleInput = screen.getByLabelText('Título');
    await user.clear(titleInput);
    await user.type(titleInput, 'Presentación finalizada');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(screen.getByText('Presentación finalizada')).toBeInTheDocument();

    // Comprueba persistencia tras desmontar y volver a montar el widget
    unmount();
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Presentación finalizada')).toBeInTheDocument();
    });

    // Elimina la actividad usando confirmación en línea
    await user.click(
      screen.getByRole('button', { name: /Eliminar Presentación finalizada/i }),
    );
    await user.click(
      screen.getByRole('button', {
        name: /Confirmar eliminar Presentación finalizada/i,
      }),
    );

    expect(
      screen.queryByText('Presentación finalizada'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Sin reuniones ni pendientes')).toBeInTheDocument();
  });

  it('switches across all 4 feminine themes, updates opacity, and toggles pin state', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const card = container.querySelector('.widget-card');
    expect(card).toHaveAttribute('data-theme', 'rose-gold');

    await user.click(
      screen.getByRole('button', { name: 'Cambiar tema y opacidad' }),
    );

    await user.click(screen.getByRole('radio', { name: /Noche Ciruela/i }));
    expect(card).toHaveAttribute('data-theme', 'plum-night');

    await user.click(screen.getByRole('radio', { name: /Boho Terracota/i }));
    expect(card).toHaveAttribute('data-theme', 'boho-terracotta');

    await user.click(screen.getByRole('radio', { name: /Lavanda Pastel/i }));
    expect(card).toHaveAttribute('data-theme', 'lavender');

    const slider = screen.getByLabelText('Opacidad del fondo');
    fireEvent.change(slider, { target: { value: '75' } });
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(card).toHaveStyle({ '--widget-alpha': '0.75' });

    const autoStartSwitch = screen.getByRole('switch', {
      name: 'Iniciar con Windows',
    });
    expect(autoStartSwitch).toHaveAttribute('aria-checked', 'true');
    await user.click(autoStartSwitch);
    expect(autoStartSwitch).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => {
      expect(screen.getByText('Tienes la última versión')).toBeInTheDocument();
    });

    const pinButton = screen.getByRole('button', {
      name: 'Fijar widget encima',
    });
    await user.click(pinButton);
    expect(
      screen.getByRole('button', { name: 'Desfijar widget' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('navigates between months and returns to today', async () => {
    const user = userEvent.setup();
    render(<App />);

    const heading = screen.getByRole('heading', { level: 1 });
    const initialMonthText = heading.textContent;

    await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(heading.textContent).not.toBe(initialMonthText);

    await user.click(screen.getByRole('button', { name: 'Hoy' }));
    expect(heading.textContent).toBe(initialMonthText);
  });

  it('configures global notifications and custom per-activity reminders with live preview', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    // Abre el popover de notificaciones y envía un aviso de prueba
    await user.click(
      screen.getByRole('button', { name: 'Configurar notificaciones' }),
    );
    const traySwitch = screen.getByRole('switch', {
      name: 'Seguir en bandeja al cerrar',
    });
    expect(traySwitch).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('button', { name: 'Probar' }));
    await waitFor(() => {
      expect(
        screen.getByText(/Notificación de prueba: tus recordatorios están listos/i),
      ).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'OK' }));
    await user.click(
      screen.getByRole('button', { name: 'Cerrar ajustes de notificaciones' }),
    );

    // Crea una reunión con 3 avisos individuales: 1 día antes, 30 min antes y hora exacta
    await user.click(screen.getByRole('button', { name: /Nuevo/i }));
    await user.click(screen.getByRole('button', { name: 'Reunión' }));
    await user.type(screen.getByLabelText('Título'), 'Llamada con cliente');
    fireEvent.change(screen.getByLabelText(/Hora/i), {
      target: { value: '15:00' },
    });
    await user.click(screen.getByRole('button', { name: 'Personalizar' }));
    await user.click(screen.getByRole('button', { name: '3 avisos' }));

    fireEvent.change(screen.getByLabelText('Periodo aviso 1'), {
      target: { value: 'days' },
    });
    fireEvent.change(screen.getByLabelText('Valor aviso 1'), {
      target: { value: '1' },
    });
    fireEvent.change(screen.getByLabelText('Periodo aviso 2'), {
      target: { value: 'minutes' },
    });
    fireEvent.change(screen.getByLabelText('Valor aviso 2'), {
      target: { value: '30' },
    });
    fireEvent.change(screen.getByLabelText('Periodo aviso 3'), {
      target: { value: 'exact' },
    });

    // Verifica la vista previa en vivo (1 día antes, 14:30 y 15:00)
    expect(screen.getByText(/14:30 · 15:00/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(screen.getByText('Llamada con cliente')).toBeInTheDocument();
    expect(
      screen.getByLabelText('1 d · 30 min · hora exacta'),
    ).toBeInTheDocument();

    // Crea un pendiente sin hora con 3 avisos durante el día
    await user.click(screen.getByRole('button', { name: /Nuevo/i }));
    await user.type(screen.getByLabelText('Título'), 'Pagar servicios');
    await user.click(screen.getByRole('button', { name: 'Personalizar' }));
    await user.click(screen.getByRole('button', { name: '3 avisos' }));
    fireEvent.change(screen.getByLabelText('Periodo aviso 1'), {
      target: { value: 'exact' },
    });
    fireEvent.change(screen.getByLabelText('Periodo aviso 2'), {
      target: { value: 'exact' },
    });
    fireEvent.change(screen.getByLabelText('Periodo aviso 3'), {
      target: { value: 'exact' },
    });
    expect(screen.getByText(/08:00 · 14:00 · 20:00/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(screen.getByLabelText('3 avisos durante el día')).toBeInTheDocument();

    // Verifica que la regla personalizada persiste al remontar
    unmount();
    render(<App />);
    await waitFor(() => {
      expect(
        screen.getByLabelText('1 d · 30 min · hora exacta'),
      ).toBeInTheDocument();
      expect(
        screen.getByLabelText('3 avisos durante el día'),
      ).toBeInTheDocument();
    });
  });
});
