(function(){
document.querySelectorAll('[data-plan]').forEach(link=>{
const plano=link.dataset.plan;
const parts=['Olá, Lucas! Vim pela página de Atendimento Presencial LM.','Tenho interesse no plano '+(plano==='indefinido'?'presencial':plano)+'.'];
parts.push('Gostaria de saber como começar.');
parts.push('Gostaria de consultar a disponibilidade de horários em Jaú.');
link.href='https://wa.me/5514991174500?text='+encodeURIComponent(parts.join(' '));
});
})();
