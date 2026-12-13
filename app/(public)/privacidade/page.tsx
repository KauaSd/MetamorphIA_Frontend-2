import Titulo from "@/components/public/TituloTermos";

export default function Privacidade(){
    return(
        <div className="flex justify-center items-center text-primary mt-20">
            <div className="bg-surface-base w-800 h-auto p-10 rounded-[70px] flex flex-col gap-10">
                <div className="flex flex-col gap-1">
                    <p className="font-(family-name:--font-text-me-one) text-3xl">Política de Privacidade</p>
                    <div className="flex flex-row gap-1 text-secondary text-sm items-center">
                        <p className="font-bold">Última atualização:</p>
                        <p>dezembro de 2026</p>
                    </div>
                </div>
                <div className="text-sm text-justify flex flex-col gap-10">
                    <div>
                        <Titulo titulo="1. Compromisso com a Privacidade" />
                        <p>A MetamorphIA trata a privacidade com máxima seriedade, especialmente por lidar com informações de crianças em contexto educacional. Esta Política de Privacidade descreve de forma transparente quais dados são coletados, como são utilizados, por quanto tempo são armazenados e quais são os direitos dos usuários, em conformidade com a <span className="font-bold">Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018)</span>.</p>
                    </div>
                    <div>
                        <Titulo titulo="2. Dados Coletados" />
                        <p>A MetamorphIA coleta apenas os dados pessoais necessários à identificação dos usuários, ao funcionamento da plataforma e à disponibilização de seus recursos pedagógicos e administrativos. As informações são organizadas nas seguintes categorias:
                            <br></br><br></br>
                            <span className="font-bold">a) Dados do Professor (titular da conta):</span><br></br>
                            - Nome completo;<br></br>
                            - Endereço de e-mail;<br></br>
                            - Credenciais de acesso (login e senha protegida por hash).
                            <br></br><br></br>
                            <span className="font-bold">b) Dados dos Estudantes (inseridos pelo professor):</span><br></br>
                            - Nome completo do estudante;<br></br>
                            - Idade;<br></br>
                            - Turma/série<br></br>
                            - Diagnósticos de neurodivergência, quando informados;<br></br>
                            - Perfil pedagógico, observações bimestrais, metas, indicadores, PEIs, sugestões validadas, conversas e arquivos enviados ao sistema;<br></br>
                            - Professor responsável pelo acompanhamento, quando aplicável.
                            <br></br><br></br>
                            <span className="font-bold">c) Dados das Turmas:</span><br></br>
                            - Identificação ou nome das turmas;<br></br>
                            - Componentes curriculares vinculados.
                            <br></br><br></br>
                            <span className="font-bold">d) Dados das Instituições de Ensino:</span><br></br>
                            - Informações de identificação da instituição;<br></br>
                            - Dados dos professores vinculados;<br></br>
                            - Informações necessárias ao gerenciamento dos estudantes e recursos compartilhados.
                            <br></br><br></br>
                            <span className="font-bold">e) Dados relacionados aos Planos de Assinatura:</span><br></br>
                            - Modalidade de plano contratada;<br></br>
                            - Informações sobre a situação da assinatura;<br></br>
                            - Quantidade de estudantes, professores e recursos utilizados;<br></br>
                            - Registros necessários ao controle dos limites e funcionalidades disponibilizadas em cada modalidade;<br></br>
                            - Informações relacionadas ao histórico de contratação e pagamentos, quando aplicável.
                            <br></br><br></br>
                        </p>
                        <p className="italic text-secondary ml-20"><span className="font-bold">Nota:</span> A MetamorphIA adota o <span className="font-bold">princípio da necessidade</span>, buscando limitar a coleta de informações àquelas pertinentes ao funcionamento de seus serviços. Dessa forma, a plataforma <span className="font-bold">não solicita</span> rotineiramente dados pessoais dos responsáveis legais dos estudantes, como nomes e contatos telefônicos, sem prejuízo da necessidade de obtenção das autorizações legalmente exigidas para o tratamento dos dados dos menores de idade.</p>
                    </div>
                    <div>
                        <Titulo titulo="3. Dados Sensíveis" />
                        <p>Os diagnósticos de neurodivergência cadastrados na MetamorphIA são considerados <span className="font-bold">dados pessoais sensíveis</span> conforme o art. 5º, inciso II, da Lei Geral de Proteção de Dados Pessoais (LGPD), por estarem relacionados à saúde dos estudantes.
                            <br></br><br></br>
                            O tratamento dessas informações ocorre exclusivamente para finalidades pedagógicas, sendo utilizado pela inteligência artificial da plataforma para auxiliar na adaptação de atividades escolares, na elaboração de sugestões educacionais e na geração de Planos Educacionais Individualizados (PEIs).
                            <br></br><br></br>
                            Considerando a natureza sensível dessas informações e o público atendido pela plataforma, a MetamorphIA estabelece as seguintes diretrizes:
                            <br></br><br></br>
                            - Utilização dos diagnósticos exclusivamente para as funcionalidades pedagógicas da plataforma;<br></br>
                            - Não utilização dos dados para publicidade, comercialização ou perfilamento externo;<br></br>
                            - Adoção de medidas técnicas e administrativas destinadas à proteção das informações;<br></br>
                            - Observância das disposições legais relativas ao tratamento de dados pessoais sensíveis e de dados de crianças e adolescentes.
                            <br></br>
                            <br></br>
                            As informações utilizadas nas funcionalidades de inteligência artificial também deverão observar as condições de proteção e confidencialidade estabelecidas para os serviços externos integrados à plataforma.
                        </p>
                    </div>
                    <div>
                        <Titulo titulo="4. Finalidade do Tratamento de Dados" />
                        <p>Os dados coletados são utilizados para:
                                <br></br><br></br>
                            - Autenticação e gestão da conta do professor;<br></br>
                            - Personalização das adaptações pedagógicas sugeridas pela IA;<br></br>
                            - Geração assistida do Plano Educacional Individualizado (PEI);<br></br>
                            - Melhoria contínua dos modelos e funcionalidades da plataforma (de forma anonimizada).
                        </p>
                    </div>
                    <div>
                        <Titulo titulo="5. Base Legal" />
                        <p>O tratamento dos dados pessoais realizados pela MetamorphIA fundamenta-se nas hipóteses legais previstas na Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais - LGPD), considerando a natureza das informações e as finalidades de cada operação.
                            <br></br><br></br>
                            Entre as bases legais aplicáveis, destacam-se:
                            <br></br><br></br>
                            - <span className="font-bold">Consentimento</span> (art. 7º, inciso I): utilizados para o tratamento de dados pessoais comuns quando obtido de maneira livre, informada e inequívoca, para finalidades determinadas;<br></br>
                            - <span className="font-bold">Execução de contrato</span> (art. 7º, inciso V): aplicável ao tratamento de informações necessárias à disponibilização das funcionalidades contratadas, ao gerenciamento das contas e à administração dos planos de assinatura;<br></br>
                            - <span className="font-bold">Consentimento específico destacado</span> (art. 11, inciso I): aplicável ao tratamento de dados pessoais sensíveis, quando obtidos do titular ou de seu responsável legal, conforme as exigências estabelecidas pela legislação.
                            <br></br><br></br>
                            O tratamento de dados pessoais de crianças e adolescentes deverá observar seu melhor interesse, conforme estabelecido pelo art. 14 da LGPD, considerando as condições legais aplicáveis a cada faixa etária.
                            <br></br><br></br>
                            A MetamorphIA busca limitar o tratamento das informações às finalidades pedagógicas e administrativas informadas aos usuários, não utilizando os dados cadastrados para finalidades incompatíveis com aquelas que justificam sua coleta.
                        </p>
                    </div>
                    <div>
                        <Titulo titulo="6. Compartilhamento de Dados" />
                        <p>A MetamorphIA <span className="font-bold">não vende, aluga ou cede</span> dados pessoais a terceiros. Os dados poderão ser compartilhados apenas nas seguintes situações:
                            <br></br><br></br>
                            - Com prestadores de serviços de infraestrutura tecnológica (como serviços de nuvem), vinculados por contrato à mesma obrigação de sigilo;<br></br>
                            - Quando exigido por determinação legal ou judicial;<br></br>
                            - Com provedores de IA, como Groq ou Google Gemini, conforme a configuração do serviço. A elaboração de PEIs e as conversas podem envolver trechos de materiais, informações de perfil e dados sensíveis fornecidos pelo professor. A filtragem automática não garante o anonimato dos textos livres.<br></br><br></br>
                            Para gerar uma sugestão no acompanhamento bimestral, o painel usa disciplina, série e foco pedagógico. A pergunta não inclui o campo de observação nem o nome do aluno. Instruções personalizadas da conta também podem ser processadas. Evite inserir nomes, documentos ou contatos nessas instruções e nos materiais enviados.<br></br><br></br>
                            O cadastro por um professor não substitui a autorização necessária para o tratamento de dados da criança. A escola e os responsáveis pelo tratamento devem verificar a base legal aplicável antes do uso.
                        </p>
                    </div>
                    <div>
                        <Titulo titulo="7. Armazenamento e Segurança" />
                        <p>Os dados tratados pela MetamorphIA são armazenados em sistemas de gerenciamento de banco de dados e serviços de infraestrutura tecnológica utilizados pela plataforma.
                        <br></br><br></br>
                        A proteção das informações é realizada por meio de medidas técnicas e administrativas destinadas a reduzir os riscos de acesso não autorizado, alteração, perda, divulgação ou destruição indevida dos dados.
                        <br></br><br></br>
                        Entre as medidas adotadas pela plataforma, destacam-se o gerenciamento de permissões de acesso, a proteção das credenciais dos usuários e a utilização de conexões seguras para a comunicação entre os componentes do sistema.
                        <br></br><br></br>
                        O acesso às informações dos estudantes é condicionado às permissões estabelecidas para cada modalidade de conta, permitindo que os dados sejam visualizados pelos professores responsáveis e, nos planos institucionais, pelos profissionais autorizados a compartilhar os respectivos registros.
                        <br></br><br></br>
                        A MetamorphIA também considera as práticas de segurança e proteção de dados dos serviços externos utilizados em sua infraestrutura, buscando garantir que o tratamento das informações ocorra de acordo com as disposições da LGPD.
                        </p>
                    </div>
                    <div>
                        <Titulo titulo="8. Retenção de Dados" />
                        <p>Os dados são mantidos pelo período necessário à prestação do serviço ou enquanto a conta do professor estiver ativa. Após o encerramento da conta, os dados serão anonimizados ou excluídos em até <span className="font-bold">30 (trinta) dias</span>, salvo obrigação legal que exija retenção por período superior.</p>
                    </div>
                    <div>
                        <Titulo titulo="9. Direitos do Usuário" />
                        <p>
                            O professor, como titular dos dados de sua conta, e como responsável pelo cadastro dos dados dos estudantes, pode a qualquer momento:
                            <br></br><br></br>
                            - Acessar os dados armazenados em sua conta;<br></br>
                            - Corrigir informações incorretas ou desatualizadas;<br></br>
                            - Solicitar a exclusão dos dados de um ou mais estudantes;<br></br>
                            - Revogar o consentimento para o tratamento dos dados;<br></br>
                            - Solicitar a portabilidade dos dados;<br></br>
                            - Obter informações sobre o compartilhamento realizado.
                            <br></br><br></br>
                            Para exercer qualquer desses direitos, o usuário pode entrar em contato pelo e-mail indicado na seção 11.
                        </p>
                    </div>
                    <div>
                        <Titulo titulo="10. Cookies" />
                        <p>O navegador usa armazenamento local para manter a sessão e as preferências. Durante a recuperação de senha, o identificador e o token temporário ficam no armazenamento da sessão. Em um computador compartilhado, encerre a sessão ao terminar. Não são utilizados cookies de rastreamento publicitário ou de terceiros para fins de perfilamento.</p>
                    </div>
                    <div>
                        <Titulo titulo="11. Encarregado pelo Tratamento de Dados" />
                        <p>Em conformidade com o art. 41 da LGPD, a MetamorphIA designa um Encarregado pelo Tratamento de Dados Pessoais, que pode ser contatado pelo e-mail: <span className="font-bold">privacidade@metamorphia.com.br</span></p>
                    </div>
                    <div>
                        <Titulo titulo="12. Alterações nesta Política" />
                        <p>Esta Política de Privacidade pode ser atualizada periodicamente. Alterações relevantes serão comunicadas ao usuário por e-mail ou notificação na plataforma. Recomendamos a revisão periódica deste documento.</p>
                    </div>
                </div>
            </div>
        </div>
    )
}