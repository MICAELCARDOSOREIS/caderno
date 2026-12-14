// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { CadernoState } from "@/shared/types/domain";
import { reminder } from "./push";

const state: CadernoState = {
  user:{name:"A",email:"teste@example.org",authenticated:true},
  tasks:[{id:"a",time:"10:00",date:"2026-12-14",completed:false,title:"Título privado",subtitle:"",category:"work"}],
  goals:[{id:"g",title:"Aprender",description:"",current:1,target:3,unitLabel:"itens",role:"work",badgeLabel:"Projeto"}],
  habits:[{id:"h",title:"Ler",description:"",completedToday:false,frequency:"Diário"}],
  focus:{priorityTitle:"",priorityDescription:"",durationMinutes:25},ideas:[],spaces:[],library:[],conversations:[],
};
describe("Lembretes em São Paulo", () => {
  it("não inclui o conteúdo de uma tarefa em notificações", () => {
    expect(reminder(state,new Date("2026-12-14T13:00Z"))).toBe("Uma tarefa agendada para agora.");
    expect(reminder(state,new Date("2026-12-14T13:01Z"))).toBe("");
  });
  it("revisa metas na segunda e hábitos diários ao anoitecer", () => {
    expect(reminder(state,new Date("2026-12-14T12:00Z"))).toContain("metas");
    expect(reminder(state,new Date("2026-12-15T12:00Z"))).toBe("");
    expect(reminder(state,new Date("2026-12-14T22:00Z"))).toContain("hábitos");
    expect(reminder({...state,habits:[{...state.habits[0],dates:["2026-12-14"]}]},new Date("2026-12-14T22:00Z"))).toBe("");
  });
});
