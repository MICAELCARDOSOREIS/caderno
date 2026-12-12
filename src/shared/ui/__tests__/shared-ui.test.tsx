import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Badge, Button, Checkbox, Modal } from "@/shared/ui";

describe("shared/ui primitivos", () => {
  it("renderiza Badge com papel semântico", () => {
    render(<Badge role="focus">Foco do Dia</Badge>);
    expect(screen.getByText("Foco do Dia")).toBeInTheDocument();
  });

  it("dispara onClick no Button", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Iniciar foco</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Iniciar foco" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("alterna Checkbox acessível", () => {
    const onChange = vi.fn();
    render(
      <Checkbox
        checked={false}
        onChange={onChange}
        label="Marcar Água 2L"
        accent="habit"
      />
    );
    const box = screen.getByRole("checkbox", { name: "Marcar Água 2L" });
    expect(box).toHaveAttribute("aria-checked", "false");
    fireEvent.click(box);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("renderiza Modal quando aberto", () => {
    render(
      <Modal open={true} onClose={() => {}} title="Criar espaço">
        <p>Conteúdo do modal</p>
      </Modal>
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Criar espaço")).toBeInTheDocument();
  });
});
