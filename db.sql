USE minimundo;

DROP TABLE IF EXISTS transacao CASCADE;
DROP TABLE IF EXISTS agendamento CASCADE;
DROP TABLE IF EXISTS categoria CASCADE;
DROP TABLE IF EXISTS usuario CASCADE;

CREATE TABLE usuario (
	id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(255) DEFAULT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    senha VARCHAR(255) DEFAULT NULL,
    dia_do_salario INT NOT NULL DEFAULT 1,
    otp_code VARCHAR(6) DEFAULT NULL,
    otp_expires_at DATETIME DEFAULT NULL,
    otp_type ENUM('CADASTRO', 'RECUPERACAO') DEFAULT NULL,
    verificado BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE categoria (
	id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    tipo ENUM('RECEITA', 'DESPESA') NOT NULL,
    nome VARCHAR(40) NOT NULL,
    limite DECIMAL(10, 2) DEFAULT NULL,
    CONSTRAINT categoria_usuario_fk FOREIGN KEY (id_usuario) REFERENCES usuario (id) ON DELETE CASCADE
);

CREATE TABLE transacao (
	id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_categoria INT DEFAULT NULL,
    tipo ENUM('RECEITA', 'DESPESA') NOT NULL,
    descricao VARCHAR(60) DEFAULT "",
    valor DECIMAL(10, 2) NOT NULL DEFAULT 0,
    data_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT transacao_usuario_fk FOREIGN KEY (id_usuario) REFERENCES usuario (id) ON DELETE CASCADE,
	CONSTRAINT transacao_categoria_fk FOREIGN KEY (id_categoria) REFERENCES categoria (id) ON DELETE SET NULL
);

CREATE TABLE agendamento (
	id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_categoria INT DEFAULT NULL,
    tipo ENUM('RECEITA', 'DESPESA') NOT NULL,
    descricao VARCHAR (60) DEFAULT "",
    valor DECIMAL(10, 2) NOT NULL DEFAULT 0,
    frequencia ENUM('SEMANAL', 'MENSAL') NOT NULL,
    dia_do_mes INT DEFAULT NULL,
    dia_da_semana INT DEFAULT NULL,
    hora TIME NOT NULL,
    ultima_conclusao DATETIME DEFAULT NULL,
    CONSTRAINT agendamento_usuario_fk FOREIGN KEY (id_usuario) REFERENCES usuario (id) ON DELETE CASCADE,
    CONSTRAINT agendamento_categoria_fk FOREIGN KEY (id_categoria) REFERENCES categoria (id) ON DELETE SET NULL
);