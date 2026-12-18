package com.eldercare.model;

import jakarta.persistence.*;

/**
 * A medicine in the home's catalogue (not yet linked to a resident).
 * Table: medicines
 */
@Entity
@Table(name = "medicines")
public class Medicine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", nullable = false, unique = true, length = 100)
    private String name;

    @Column(name = "form", length = 30)
    private String form;

    @Column(name = "strength", length = 50)
    private String strength;

    @Column(name = "description", length = 255)
    private String description;

    // ----- getters and setters -----
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getForm() { return form; }
    public void setForm(String form) { this.form = form; }
    public String getStrength() { return strength; }
    public void setStrength(String strength) { this.strength = strength; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
