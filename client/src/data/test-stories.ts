export const TEST_STORIES = [
  {
    "case_id": "HU1",
    "story": {
      "role": "ciudadano",
      "need": "ver en un mapa la disponibilidad en tiempo real de bicicletas y monopatines eléctricos",
      "benefit": "poder elegir rápidamente el medio más cercano y conveniente",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "que otorgo permisos de ubicación",
        "when": "abro la aplicación",
        "then": "el mapa muestra los vehículos disponibles"
      }
    ]
  },
  {
    "case_id": "HU2_borde",
    "story": {
      "role": "",
      "need": "quiero registrar",
      "benefit": "",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "",
        "when": "presiono registrar",
        "then": ""
      }
    ]
  },
  {
    "case_id": "HU3",
    "story": {
      "role": "usuario frecuente",
      "need": "guardar mis rutas favoritas",
      "benefit": "acceder más rápido en el futuro",
      "free_context": "incluir nombre de ruta"
    },
    "acceptance_criteria": [
      {
        "given": "que estoy logueado",
        "when": "guardo una ruta",
        "then": "aparece en la lista de favoritas"
      }
    ]
  },
  {
    "case_id": "HU4_borde",
    "story": {
      "role": "persona",
      "need": "quiero ver datos",
      "benefit": "para usar",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "",
        "when": "",
        "then": "me muestra algo"
      }
    ]
  },
  {
    "case_id": "HU5",
    "story": {
      "role": "administrador",
      "need": "gestionar los vehículos disponibles",
      "benefit": "mantener la información siempre actualizada",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "que ingreso al panel",
        "when": "modifico estado de vehículo",
        "then": "el sistema actualiza el mapa en tiempo real"
      }
    ]
  },
  {
    "case_id": "HU6_borde",
    "story": {
      "role": "",
      "need": "quiero",
      "benefit": "para",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "",
        "when": "",
        "then": ""
      }
    ]
  },
  {
    "case_id": "HU7",
    "story": {
      "role": "visitante",
      "need": "consultar la disponibilidad de bicicletas sin registrarme",
      "benefit": "decidir si vale la pena usar la aplicación",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "que abro la app sin login",
        "when": "entro a mapa",
        "then": "veo la cantidad de bicicletas y scooters disponibles"
      }
    ]
  },
  {
    "case_id": "HU8",
    "story": {
      "role": "usuario",
      "need": "recibir notificaciones cuando un vehículo esté cerca",
      "benefit": "aprovechar la disponibilidad rápidamente",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "que activo notificaciones",
        "when": "un vehículo entra a mi radio",
        "then": "recibo una alerta en el celular"
      }
    ]
  },
  {
    "case_id": "HU9_borde",
    "story": {
      "role": "yo",
      "need": "quiero todo",
      "benefit": "para todo",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "nada",
        "when": "nada",
        "then": "todo"
      }
    ]
  },
  {
    "case_id": "HU10",
    "story": {
      "role": "usuario",
      "need": "ver historial de viajes",
      "benefit": "llevar control de mis gastos en movilidad",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "que estoy logueado",
        "when": "entro al historial",
        "then": "veo mis viajes anteriores con costo y distancia"
      }
    ]
  },
  {
    "case_id": "HU11",
    "story": {
      "role": "usuario con discapacidad visual",
      "need": "acceder a información con lector de pantalla",
      "benefit": "poder usar la aplicación sin barreras",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "que tengo activado lector",
        "when": "entro a la app",
        "then": "la información es leída correctamente"
      }
    ]
  },
  {
    "case_id": "HU12_borde",
    "story": {
      "role": "",
      "need": "",
      "benefit": "",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "",
        "when": "",
        "then": ""
      }
    ]
  },
  {
    "case_id": "HU13",
    "story": {
      "role": "ciudadano consciente",
      "need": "ver estadísticas de ahorro de CO2 usando bicicletas en vez de autos",
      "benefit": "sentirme motivado a usar transporte sustentable",
      "free_context": ""
    },
    "acceptance_criteria": [
      {
        "given": "que consulto mi perfil",
        "when": "veo estadísticas",
        "then": "aparece mi ahorro acumulado de CO2"
      }
    ]
  },
  {
    "case_id": "HU100_1",
    "story": {
      "role": "ciudadano",
      "need": "visualizar en un mapa la disponibilidad de bicicletas y monopatines eléctricos dentro de 500 m con actualización automática cada 30 s",
      "benefit": "elegir el vehículo más conveniente según ETA y nivel de batería",
      "free_context": "precisión de ubicación ≤ 10 m; latencia de datos ≤ 3 s; conveniencia: ETA mínima, luego batería mayor, luego menor distancia"
    },
    "acceptance_criteria": [
      {
        "given": "que otorgo permisos de ubicación y el GPS reporta precisión ≤ 10 m",
        "when": "abro la aplicación en la vista de mapa",
        "then": "veo mi ubicación centrada y un radio de 500 m con vehículos diferenciados por ícono"
      },
      {
        "given": "que existen vehículos con batería ≥ 30 % dentro de 500 m",
        "when": "toco 'Sugerir más conveniente'",
        "then": "la app resalta el vehículo con ETA mínima; si empata, mayor batería; si persiste, menor distancia"
      },
      {
        "given": "que permanezco en la vista de mapa",
        "when": "transcurren 30 s",
        "then": "la disponibilidad se actualiza automáticamente con latencia ≤ 3 s"
      }
    ]
  },
  {
    "case_id": "HU100_2",
    "story": {
      "role": "usuario frecuente",
      "need": "consultar mi historial de viajes con detalle de costo, distancia y ahorro de CO2",
      "benefit": "monitorear mis gastos y motivarme a usar transporte sustentable",
      "free_context": "cada viaje incluye fecha, hora, distancia km, costo en moneda local y CO2 ahorrado en kg; rango consultable: últimos 12 meses"
    },
    "acceptance_criteria": [
      {
        "given": "que estoy autenticado",
        "when": "entro a la sección 'Historial de viajes'",
        "then": "veo una lista de viajes de los últimos 12 meses con fecha, distancia, costo y CO2 ahorrado"
      },
      {
        "given": "que tengo ≥ 1 viaje registrado",
        "when": "selecciono un viaje de la lista",
        "then": "se despliega una tarjeta con todos los detalles del viaje"
      },
      {
        "given": "que no hay viajes en el rango seleccionado",
        "when": "consulto el historial",
        "then": "se muestra el mensaje 'No existen viajes en este periodo'"
      }
    ]
  }
];